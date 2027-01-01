-- Admin can activate or deactivate a plan. Owners can buy a year, with extra stickers, on one page.
-- Call 112, family contacts and medical details keep working whatever the plan is.
alter table ridesafe.riders add column paused boolean not null default false;
update ridesafe.settings set data = '{"trial":true}'::jsonb || data where id = true;

create or replace function ridesafe.check_data(d jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
begin
  if d is null or jsonb_typeof(d) <> 'object' or octet_length(d::text) > 250000 then raise exception 'bad_details'; end if;
  if coalesce(trim(d->>'name'),'') = '' or coalesce(trim(d->>'plate'),'') = '' or coalesce(d->>'mobile','') !~ '^[6-9][0-9]{9}$'
     or jsonb_typeof(d->'contacts') is distinct from 'array' or jsonb_array_length(d->'contacts') not between 1 and 5
     or jsonb_typeof(d->'privacy') is distinct from 'object' then raise exception 'bad_details'; end if;
  if d ? 'photo' and coalesce(d->>'photo','') !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then d := d - 'photo'; end if;
  return (d - array['code','planEnds','joined','hasPin','policeCode','docViews','docsLink','notes','planOff']) || jsonb_build_object('docs', ridesafe.clean_docs(d->'docs'));
end $$;

create or replace function ridesafe.mine(r ridesafe.riders) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('rider', r.data || jsonb_build_object('code', r.code, 'planEnds', coalesce(r.plan_ends::text, ''), 'joined', r.joined, 'planOff', r.paused, 'hasPin', r.pin_hash is not null, 'policeCode', r.police_code,
      'docViews', coalesce((select jsonb_agg(jsonb_build_object('name', v.name, 'badge', v.badge, 'at', v.at) order by v.at desc) from (select * from ridesafe.doc_views where rider_id = r.id order by at desc limit 20) v), '[]'),
      'notes', coalesce((select jsonb_agg(jsonb_build_object('token', x.token, 'at', x.at, 'text', x.body, 'photo', x.photo is not null, 'voice', x.voice is not null) order by x.at desc) from (select * from ridesafe.notes where rider_id = r.id and at > now() - interval '7 days' order by at desc limit 20) x), '[]')),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'kind', o.kind, 'address', o.address, 'items', o.items, 'total', o.total, 'status', o.status, 'payRef', o.pay_ref, 'tracking', o.tracking,
      'at', (o.created_at at time zone 'Asia/Kolkata')::date) order by o.created_at desc) from ridesafe.orders o where o.rider_id = r.id), '[]'::jsonb)) $$;

create or replace function public.scan(p_code text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r ridesafe.riders; d jsonb; p jsonb; live boolean; extra boolean; ended boolean; first text;
begin
  select * into r from ridesafe.riders where code = upper(p_code); if not found then return null; end if;
  d := r.data; p := d->'privacy'; ended := r.paused or coalesce(r.plan_ends < ridesafe.today(), false);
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
    'age', case when live and p->'age' = 'true' and d->>'dob' ~ '^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}$' then to_char(ridesafe.today(), 'YYYY')::int - left(d->>'dob', 4)::int - (to_char(ridesafe.today(), 'MM-DD') < substr(d->>'dob', 6))::int end,
    'docs', case when extra then ridesafe.docs_for(d, 'qr') else '[]' end, 'police', extra and ridesafe.docs_for(d, 'police') <> '[]',
    'ended', ended, 'stolen', coalesce(d->'stolen' = 'true', false), 'stopped', not live);
end $$;

create or replace function public.police_docs(p_code text, p_pin text, p_name text, p_badge text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; k text;
begin
  select * into r from ridesafe.riders where code = upper(p_code); if not found then raise exception 'not_found'; end if; k := 'police:' || r.id;
  if r.data->'stopped' = 'true' or r.paused or r.plan_ends < ridesafe.today() then return '{"error":"none"}'; end if;
  if length(trim(coalesce(p_name, ''))) not between 2 and 60 or length(trim(coalesce(p_badge, ''))) not between 2 and 80 then raise exception 'bad_details'; end if;
  if ridesafe.locked(k) then return '{"error":"locked"}'; end if;
  if p_pin is distinct from r.police_code then perform ridesafe.miss(k); return '{"error":"wrong"}'; end if;
  delete from ridesafe.locks where key = k; insert into ridesafe.doc_views (rider_id, name, badge) values (r.id, trim(p_name), trim(p_badge));
  return jsonb_build_object('docs', ridesafe.docs_for(r.data, 'police'));
end $$;

create or replace function public.sign_up(p_key text, p_pin text, p_data jsonb, p_lead uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; d jsonb := ridesafe.check_data(p_data); h text := ridesafe.pin(p_pin);
begin
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'bad_key'; end if;
  if (select count(*) from ridesafe.riders where created_at > now() - interval '1 hour') >= 200 then raise exception 'too_busy'; end if;
  begin insert into ridesafe.riders (code, data, joined, pin_hash, paused) values (ridesafe.new_code(), d, ridesafe.today(), h, coalesce((select s.data->'trial' = 'false' from ridesafe.settings s where s.id), false)) returning * into r; exception when unique_violation then raise exception 'mobile_used'; end;
  insert into ridesafe.sessions (key_hash, rider_id) values (ridesafe.hash(p_key), r.id);
  delete from ridesafe.leads where id = p_lead or data->>'mobile' = d->>'mobile'; return ridesafe.mine(r);
end $$;

create or replace function ridesafe.make_order(r ridesafe.riders, p_kind text, p_qty jsonb, p_address text) returns text language plpgsql volatile set search_path = '' as $$
declare s jsonb; q jsonb := '{}'; k text; n int; t int := 0; names text[] := '{}'; a text := trim(coalesce(p_address, '')); i text;
begin
  select data into s from ridesafe.settings;
  if p_kind not in ('plan','renew','stickers') or p_kind is null then raise exception 'bad_details'; end if;
  if p_kind <> 'renew' and length(a) not between 8 and 300 then raise exception 'bad_address'; end if;
  if p_kind = 'plan' and r.plan_ends is not null or p_kind = 'renew' and r.plan_ends is null then raise exception 'bad_details'; end if;
  if p_kind <> 'stickers' then
    select o.id into i from ridesafe.orders o where o.rider_id = r.id and o.kind = p_kind and o.status = 'To pay' and o.pay_ref <> '' limit 1; if i is not null then return i; end if;
    delete from ridesafe.orders where rider_id = r.id and kind = p_kind and status = 'To pay';
  end if;
  if p_kind = 'plan' then t := (s#>>'{prices,plan}')::int; q := case when r.data->>'kind' = 'car' then '{"car":2}'::jsonb else '{"helmet":1,"bike":1}'::jsonb end;
    names := array['First year', case when r.data->>'kind' = 'car' then '2 car stickers' else '1 helmet and 1 bike sticker' end];
  elsif p_kind = 'renew' then t := (s#>>'{prices,renew}')::int; names := array['Plan for 1 year'];
  end if;
  if p_kind <> 'plan' then
    foreach k in array array['helmet','bike','car','small'] loop
      n := case when p_qty->>k ~ '^[0-9]{1,2}$' then (p_qty->>k)::int else 0 end; if n > 50 then raise exception 'bad_details'; end if;
      if n > 0 then q := q || jsonb_build_object(k, n); t := t + n * (s->'prices'->>k)::int; names := names || (n || ' × ' || case k when 'small' then 'Set of 5 small' else initcap(k) || ' sticker' end); end if;
    end loop;
    if q = '{}'::jsonb and p_kind = 'stickers' then raise exception 'bad_details'; end if;
    if q <> '{}'::jsonb and length(a) not between 8 and 300 then raise exception 'bad_address'; end if;
  end if;
  insert into ridesafe.orders (id, rider_id, kind, qty, items, total, address) values ('RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)), r.id, p_kind, q, array_to_string(names, ', '), t, a) returning id into i; return i;
end $$;

create or replace function public.admin_order(p_id text, p_status text, p_tracking text) returns boolean language plpgsql security definer set search_path = '' as $$
declare o ridesafe.orders; paid boolean;
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  select * into o from ridesafe.orders where id = p_id for update; if not found then return false; end if;
  paid := p_status not in ('To pay', 'Cancelled');
  if paid and o.paid_at is null then
    if o.kind <> 'stickers' then update ridesafe.riders set paused = false, plan_ends = (greatest(coalesce(plan_ends, ridesafe.today()), ridesafe.today()) + interval '1 year')::date where id = o.rider_id; end if;
    o.paid_at := now(); if o.kind = 'renew' and o.qty = '{}'::jsonb then p_status := 'Done'; end if;
  elsif not paid and o.paid_at is not null then
    if o.kind = 'plan' then update ridesafe.riders set plan_ends = null where id = o.rider_id;
    elsif o.kind = 'renew' then update ridesafe.riders set plan_ends = (plan_ends - interval '1 year')::date where id = o.rider_id; end if;
    o.paid_at := null;
  end if;
  update ridesafe.orders set status = p_status, tracking = left(trim(coalesce(p_tracking, tracking)), 200), paid_at = o.paid_at where id = p_id; return true;
end $$;

create or replace function public.admin_data() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'riders', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'code', r.code, 'name', r.data->>'name', 'mobile', r.data->>'mobile', 'plate', r.data->>'plate', 'kind', r.data->>'kind',
        'vehicle', concat_ws(', ', nullif(trim(concat_ws(' ', r.data->>'brand', r.data->>'model')), ''), nullif(r.data->>'colour', '')), 'area', r.data->>'area', 'address', r.data->>'address', 'joined', r.joined, 'ends', coalesce(r.plan_ends::text, ''),
        'paused', r.paused, 'stopped', coalesce(r.data->'stopped' = 'true', false), 'stolen', coalesce(r.data->'stolen' = 'true', false), 'scans', (select count(*) from ridesafe.scans s where s.rider_id = r.id)) order by r.created_at desc)
      from (select * from ridesafe.riders order by created_at desc limit 2000) r), '[]'::jsonb),
    'rider_count', (select count(*) from ridesafe.riders),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'riderId', r.id, 'kind', o.kind, 'qty', o.qty, 'name', r.data->>'name', 'mobile', r.data->>'mobile', 'plate', r.data->>'plate', 'code', r.code, 'words', r.data->>'words', 'colour', r.data->>'stickerColour',
        'address', o.address, 'items', o.items, 'total', o.total, 'status', o.status, 'payRef', o.pay_ref, 'tracking', o.tracking, 'at', (o.created_at at time zone 'Asia/Kolkata')::date) order by o.created_at desc)
      from (select * from ridesafe.orders order by created_at desc limit 2000) o join ridesafe.riders r on r.id = o.rider_id), '[]'::jsonb),
    'leads', coalesce((select jsonb_agg(l.data || jsonb_build_object('id', l.id, 'status', l.status, 'at', l.updated_at) order by l.updated_at desc) from (select * from ridesafe.leads order by updated_at desc limit 1000) l), '[]'::jsonb),
    'scans', coalesce((select jsonb_agg(jsonb_build_object('at', s.at, 'name', r.data->>'name', 'plate', r.data->>'plate', 'code', r.code) order by s.at desc)
      from (select * from ridesafe.scans order by at desc limit 500) s join ridesafe.riders r on r.id = s.rider_id), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(jsonb_build_object('at', g.at, 'who', g.who, 'what', g.what) order by g.id desc) from (select * from ridesafe.log order by id desc limit 100) g), '[]'::jsonb),
    'admins', (select jsonb_agg(a.email order by a.added_at) from ridesafe.admins a), 'settings', (select data from ridesafe.settings));
end $$;

create or replace function public.admin_settings(p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d jsonb; k text; pr jsonb := '{}';
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  foreach k in array array['plan','renew','helmet','bike','car','small'] loop
    if coalesce(p_data->'prices'->>k, '') !~ '^[0-9]{1,5}$' then raise exception 'bad_price'; end if; pr := pr || jsonb_build_object(k, (p_data->'prices'->>k)::int);
  end loop;
  if coalesce(p_data->>'upi','') !~ '^([A-Za-z0-9._-]{2,64}@[A-Za-z0-9.]{2,32})?$' then raise exception 'bad_upi'; end if;
  if coalesce(p_data->>'whatsapp','') !~ '^([6-9][0-9]{9})?$' then raise exception 'bad_whatsapp'; end if;
  d := jsonb_build_object('open', coalesce(p_data->'open' = 'true', false), 'business', left(trim(coalesce(p_data->>'business','')), 60), 'upi', coalesce(p_data->>'upi', ''), 'payee', left(trim(coalesce(p_data->>'payee','')), 60),
    'whatsapp', coalesce(p_data->>'whatsapp', ''), 'email', left(trim(coalesce(p_data->>'email','')), 80), 'promo', left(trim(coalesce(p_data->>'promo','')), 120), 'prices', pr, 'trial', coalesce(p_data->'trial' <> 'false', true));
  if d->'open' = 'true' and (d->>'upi' = '' or d->>'payee' = '' or d->>'whatsapp' = '' or d->>'business' = '') then raise exception 'need_details'; end if;
  update ridesafe.settings set data = data || d, updated_at = now() where id = true returning data into d; perform ridesafe.note('Changed shop settings'); return d;
end $$;

create function public.admin_plan(p_id uuid, p_on boolean, p_ends text) returns boolean language plpgsql security definer set search_path = '' as $$
declare e date := nullif(p_ends, '')::date; w text; begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  if p_on is null or p_on and e < ridesafe.today() or e > ridesafe.today() + 3700 then raise exception 'bad_date'; end if;
  update ridesafe.riders set paused = not p_on, plan_ends = e, updated_at = now() where id = p_id returning concat_ws(', ', data->>'name', data->>'plate') into w; if w is null then return false; end if;
  perform ridesafe.note(case when p_on then 'Activated ' || w || coalesce(' until ' || e, ', no end date') else 'Deactivated ' || w end); return true; end $$;

revoke execute on all functions in schema ridesafe from public, anon, authenticated;
revoke execute on function public.admin_plan(uuid,boolean,text) from public, anon;
grant execute on function public.admin_plan(uuid,boolean,text) to authenticated;
