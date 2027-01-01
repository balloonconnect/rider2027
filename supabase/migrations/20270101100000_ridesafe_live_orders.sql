-- Shop settings: one row, edited in admin. Orders stay closed until the owner opens them.
create table ridesafe.settings (id boolean primary key default true check (id), data jsonb not null, updated_at timestamptz not null default now());
alter table ridesafe.settings enable row level security;
revoke all on ridesafe.settings from public, anon, authenticated;
insert into ridesafe.settings (data) values ('{"open":false,"business":"RideSafe","upi":"","payee":"","whatsapp":"","email":"","prices":{"plan":199,"renew":99,"helmet":49,"bike":49,"car":49,"small":79}}');

-- A plan starts when a payment is confirmed. Until then plan_ends is empty.
alter table ridesafe.riders alter column plan_ends drop not null;
alter table ridesafe.orders drop constraint orders_status_check;
alter table ridesafe.orders alter column status set default 'To pay';
alter table ridesafe.orders
  add column kind text not null default 'stickers' check (kind in ('plan','renew','stickers')),
  add column qty jsonb not null default '{}', add column pay_ref text not null default '', add column tracking text not null default '', add column paid_at timestamptz,
  add constraint orders_status_check check (status in ('To pay','Paid','Printing','Posted','Done','Cancelled'));

create or replace function ridesafe.mine(r ridesafe.riders) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('rider', r.data || jsonb_build_object('code', r.code, 'planEnds', coalesce(r.plan_ends::text, ''), 'joined', r.joined),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'kind', o.kind, 'address', o.address, 'items', o.items, 'total', o.total, 'status', o.status, 'payRef', o.pay_ref, 'tracking', o.tracking,
      'at', (o.created_at at time zone 'Asia/Kolkata')::date) order by o.created_at desc) from ridesafe.orders o where o.rider_id = r.id), '[]'::jsonb)) $$;

create or replace function public.save_rider(p_key text, p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; d jsonb := ridesafe.check_data(p_data);
begin
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'bad_key'; end if;
  update ridesafe.riders set data = d, updated_at = now() where key_hash = ridesafe.hash(p_key) returning * into r;
  if not found then
    if (select count(*) from ridesafe.riders where created_at > now() - interval '1 hour') >= 200 then raise exception 'too_busy'; end if;
    insert into ridesafe.riders (code, key_hash, data, joined)
    values (ridesafe.new_code(), ridesafe.hash(p_key), d, ridesafe.today()) returning * into r;
  end if;
  return ridesafe.mine(r);
end $$;

drop function public.renew_plan_test(text);
drop function public.place_order(text, text, integer, text);

create function public.shop() returns jsonb language sql stable security definer set search_path = '' as $$ select data from ridesafe.settings $$;

-- The price always comes from the settings here, never from the phone.
create function public.place_order(p_key text, p_kind text, p_qty jsonb, p_address text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; s jsonb; q jsonb := '{}'; k text; n int; t int := 0; names text[] := '{}'; label text; a text := trim(coalesce(p_address, ''));
begin
  select * into r from ridesafe.riders where key_hash = ridesafe.hash(p_key); if not found then raise exception 'not_found'; end if;
  select data into s from ridesafe.settings; if s->'open' is distinct from 'true'::jsonb then raise exception 'closed'; end if;
  if p_kind not in ('plan','renew','stickers') or p_kind is null then raise exception 'bad_details'; end if;
  if p_kind <> 'renew' and length(a) not between 8 and 300 then raise exception 'bad_address'; end if;
  if (select count(*) from ridesafe.orders where rider_id = r.id and created_at > now() - interval '1 day') >= 10 then raise exception 'too_busy'; end if;
  if p_kind = 'plan' and r.plan_ends is not null or p_kind = 'renew' and r.plan_ends is null then raise exception 'bad_details'; end if;
  -- Asking twice for the same unpaid plan gives back the first one.
  if p_kind <> 'stickers' and exists (select 1 from ridesafe.orders where rider_id = r.id and kind = p_kind and status = 'To pay') then
    update ridesafe.orders set address = a where rider_id = r.id and kind = p_kind and status = 'To pay'; return ridesafe.mine(r);
  end if;
  if p_kind = 'plan' then
    t := (s#>>'{prices,plan}')::int; q := case when r.data->>'kind' = 'car' then '{"car":2}'::jsonb else '{"helmet":1,"bike":1}'::jsonb end;
    names := array['First year', case when r.data->>'kind' = 'car' then '2 car stickers' else '1 helmet and 1 bike sticker' end];
  elsif p_kind = 'renew' then t := (s#>>'{prices,renew}')::int; names := array['Renewal for 1 year'];
  else
    foreach k in array array['helmet','bike','car','small'] loop
      n := case when p_qty->>k ~ '^[0-9]{1,2}$' then (p_qty->>k)::int else 0 end;
      if n > 50 then raise exception 'bad_details'; end if;
      if n > 0 then q := q || jsonb_build_object(k, n); t := t + n * (s->'prices'->>k)::int;
        label := case k when 'small' then 'Set of 5 small' else initcap(k) || ' sticker' end; names := names || (n || ' × ' || label); end if;
    end loop;
    if q = '{}'::jsonb then raise exception 'bad_details'; end if;
  end if;
  insert into ridesafe.orders (id, rider_id, kind, qty, items, total, address) values ('RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)), r.id, p_kind, q, array_to_string(names, ', '), t, a);
  return ridesafe.mine(r);
end $$;

create function public.pay_ref(p_key text, p_id text, p_ref text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; x text := upper(regexp_replace(coalesce(p_ref, ''), '\s', '', 'g'));
begin
  select * into r from ridesafe.riders where key_hash = ridesafe.hash(p_key); if not found then raise exception 'not_found'; end if;
  if x !~ '^[A-Z0-9]{8,35}$' then raise exception 'bad_ref'; end if;
  update ridesafe.orders set pay_ref = x where id = p_id and rider_id = r.id and status = 'To pay'; if not found then raise exception 'not_found'; end if;
  return ridesafe.mine(r);
end $$;

create or replace function public.scan(p_code text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r ridesafe.riders; d jsonb; p jsonb; live boolean; extra boolean; ended boolean; first text;
begin
  select * into r from ridesafe.riders where code = upper(p_code); if not found then return null; end if;
  d := r.data; p := d->'privacy'; ended := r.plan_ends is null or r.plan_ends < ridesafe.today();
  live := (d->'stopped') is distinct from 'true'::jsonb; extra := live and not ended; first := split_part(trim(d->>'name'), ' ', 1);
  return jsonb_build_object(
    'code', r.code, 'first', first, 'name', case when p->'fullName' = 'true' then d->>'name' else first end,
    'photo', case when live and p->'photo' = 'true' then d->>'photo' end,
    'plate', d->>'plate', 'vehicle', concat_ws(', ', nullif(trim(concat_ws(' ', d->>'brand', d->>'model')), ''), nullif(d->>'colour', '')), 'theme', d->>'theme',
    'contacts', case when live and p->'family' = 'true' then (select coalesce(jsonb_agg(jsonb_build_object('name', c->>'name', 'relation', c->>'relation', 'mobile', c->>'mobile') order by n), '[]'::jsonb) from jsonb_array_elements(d->'contacts') with ordinality t(c, n) where c->>'mobile' ~ '^[6-9][0-9]{9}$') else '[]'::jsonb end,
    'blood', case when live and p->'blood' = 'true' then d->>'blood' else '' end, 'allergies', case when live and p->'allergies' = 'true' then d->>'allergies' else '' end,
    'medicines', case when live and p->'medicines' = 'true' then d->>'medicines' else '' end, 'conditions', case when live and p->'medicines' = 'true' then d->>'conditions' else '' end,
    'health', case when extra and p->'health' = 'true' and jsonb_typeof(d->'health') = 'object' then d->'health' end,
    'mobile', case when extra and (p->'mobile' = 'true' or p->'message' = 'true') then d->>'mobile' else '' end,
    'showMobile', extra and coalesce(p->'mobile' = 'true', false), 'canMessage', extra and coalesce(p->'message' = 'true', false),
    'email', case when extra and p->'email' = 'true' then d->>'email' else '' end,
    'instagram', case when extra and p->'social' = 'true' then d->>'instagram' else '' end, 'facebook', case when extra and p->'social' = 'true' then d->>'facebook' else '' end,
    'link', case when extra and p->'social' = 'true' then d->>'link' else '' end, 'area', case when extra and p->'area' = 'true' then d->>'area' else '' end,
    'insuranceEnds', case when extra then d->>'insuranceEnds' else '' end,
    'ended', ended, 'stolen', coalesce(d->'stolen' = 'true', false), 'stopped', not live);
end $$;

create or replace function public.admin_data() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'riders', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'code', r.code, 'name', r.data->>'name', 'mobile', r.data->>'mobile', 'plate', r.data->>'plate',
        'vehicle', concat_ws(', ', nullif(trim(concat_ws(' ', r.data->>'brand', r.data->>'model')), ''), nullif(r.data->>'colour', '')), 'area', r.data->>'area', 'joined', r.joined, 'ends', coalesce(r.plan_ends::text, ''),
        'stopped', coalesce(r.data->'stopped' = 'true', false), 'stolen', coalesce(r.data->'stolen' = 'true', false), 'scans', (select count(*) from ridesafe.scans s where s.rider_id = r.id)) order by r.created_at desc)
      from (select * from ridesafe.riders order by created_at desc limit 500) r), '[]'::jsonb),
    'rider_count', (select count(*) from ridesafe.riders),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'kind', o.kind, 'qty', o.qty, 'name', r.data->>'name', 'mobile', r.data->>'mobile', 'plate', r.data->>'plate', 'code', r.code, 'words', r.data->>'words', 'colour', r.data->>'stickerColour', 'address', o.address, 'items', o.items, 'total', o.total, 'status', o.status, 'payRef', o.pay_ref, 'tracking', o.tracking, 'at', (o.created_at at time zone 'Asia/Kolkata')::date) order by o.created_at desc)
      from (select * from ridesafe.orders order by created_at desc limit 500) o join ridesafe.riders r on r.id = o.rider_id), '[]'::jsonb),
    'scans', coalesce((select jsonb_agg(jsonb_build_object('at', s.at, 'name', r.data->>'name', 'plate', r.data->>'plate', 'code', r.code) order by s.at desc)
      from (select * from ridesafe.scans order by at desc limit 200) s join ridesafe.riders r on r.id = s.rider_id), '[]'::jsonb),
    'admins', (select jsonb_agg(a.email order by a.added_at) from ridesafe.admins a), 'settings', (select data from ridesafe.settings));
end $$;

-- Confirming a payment starts or extends the plan by a year, once. Undoing it takes the year back.
drop function public.admin_order_status(text, text);
create function public.admin_order(p_id text, p_status text, p_tracking text) returns boolean language plpgsql security definer set search_path = '' as $$
declare o ridesafe.orders; paid boolean;
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  select * into o from ridesafe.orders where id = p_id for update; if not found then return false; end if;
  paid := p_status not in ('To pay', 'Cancelled');
  if paid and o.paid_at is null then
    if o.kind <> 'stickers' then update ridesafe.riders set plan_ends = (greatest(coalesce(plan_ends, ridesafe.today()), ridesafe.today()) + interval '1 year')::date where id = o.rider_id; end if;
    o.paid_at := now(); if o.kind = 'renew' then p_status := 'Done'; end if;
  elsif not paid and o.paid_at is not null then
    if o.kind = 'plan' then update ridesafe.riders set plan_ends = null where id = o.rider_id;
    elsif o.kind = 'renew' then update ridesafe.riders set plan_ends = (plan_ends - interval '1 year')::date where id = o.rider_id; end if;
    o.paid_at := null;
  end if;
  update ridesafe.orders set status = p_status, tracking = left(trim(coalesce(p_tracking, tracking)), 200), paid_at = o.paid_at where id = p_id; return true;
end $$;

create function public.admin_settings(p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d jsonb; k text; pr jsonb := '{}';
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  foreach k in array array['plan','renew','helmet','bike','car','small'] loop
    if coalesce(p_data->'prices'->>k, '') !~ '^[0-9]{1,5}$' then raise exception 'bad_price'; end if; pr := pr || jsonb_build_object(k, (p_data->'prices'->>k)::int);
  end loop;
  if coalesce(p_data->>'upi','') !~ '^([A-Za-z0-9._-]{2,64}@[A-Za-z0-9.]{2,32})?$' then raise exception 'bad_upi'; end if;
  if coalesce(p_data->>'whatsapp','') !~ '^([6-9][0-9]{9})?$' then raise exception 'bad_whatsapp'; end if;
  d := jsonb_build_object('open', coalesce(p_data->'open' = 'true', false), 'business', left(trim(coalesce(p_data->>'business','')), 60), 'upi', p_data->>'upi', 'payee', left(trim(coalesce(p_data->>'payee','')), 60),
    'whatsapp', p_data->>'whatsapp', 'email', left(trim(coalesce(p_data->>'email','')), 80), 'prices', pr);
  if d->'open' = 'true' and (d->>'upi' = '' or d->>'payee' = '' or d->>'whatsapp' = '' or d->>'business' = '') then raise exception 'need_details'; end if;
  update ridesafe.settings set data = d, updated_at = now(); return d;
end $$;

revoke execute on function public.shop(), public.place_order(text,text,jsonb,text), public.pay_ref(text,text,text) from public;
grant execute on function public.shop(), public.place_order(text,text,jsonb,text), public.pay_ref(text,text,text) to anon;
revoke execute on function public.admin_order(text,text,text), public.admin_settings(jsonb) from public, anon;
grant execute on function public.admin_order(text,text,text), public.admin_settings(jsonb) to authenticated;
revoke execute on all functions in schema ridesafe from public, anon, authenticated;
