-- Owners log in with mobile number and a 6-digit PIN. Each phone holds its own random key; only hashes are stored.
create table ridesafe.sessions (key_hash text primary key, rider_id uuid not null references ridesafe.riders(id) on delete cascade, created_at timestamptz not null default now());
create index sessions_rider on ridesafe.sessions (rider_id);
insert into ridesafe.sessions (key_hash, rider_id) select key_hash, id from ridesafe.riders;
create function ridesafe.six() returns text language sql volatile set search_path = '' as $$ select lpad((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 7))::bit(28)::int % 1000000)::text, 6, '0') $$;
alter table ridesafe.riders drop column key_hash, add column pin_hash text, add column police_code text not null default ridesafe.six();
create unique index riders_mobile on ridesafe.riders ((data->>'mobile'));
create table ridesafe.leads (id uuid primary key, data jsonb not null, status text not null default 'New' check (status in ('New','Contacted')), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table ridesafe.doc_views (id bigint generated always as identity primary key, rider_id uuid not null references ridesafe.riders(id) on delete cascade, name text not null, badge text not null, at timestamptz not null default now());
create index doc_views_rider on ridesafe.doc_views (rider_id, at desc);
create table ridesafe.locks (key text primary key, fails int not null, until timestamptz);
create table ridesafe.log (id bigint generated always as identity primary key, at timestamptz not null default now(), who text not null, what text not null);
alter table ridesafe.sessions enable row level security; alter table ridesafe.leads enable row level security; alter table ridesafe.doc_views enable row level security; alter table ridesafe.locks enable row level security; alter table ridesafe.log enable row level security;
revoke all on all tables in schema ridesafe from public, anon, authenticated;
update ridesafe.settings set data = '{"promo":"","catalog":null}'::jsonb || data;

create function ridesafe.owner(k text) returns ridesafe.riders language sql stable set search_path = '' as $$ select r from ridesafe.sessions s join ridesafe.riders r on r.id = s.rider_id where s.key_hash = ridesafe.hash(k) $$;
create function ridesafe.locked(k text) returns boolean language plpgsql set search_path = '' as $$ begin perform pg_advisory_xact_lock(hashtext(k)); return exists (select 1 from ridesafe.locks l where l.key = k and l.until > now()); end $$;
-- Five wrong tries lock a number for 15 minutes.
create function ridesafe.miss(k text) returns void language plpgsql set search_path = '' as $$ declare n int; begin
  select case when l.until is not null then 0 else l.fails end into n from ridesafe.locks l where l.key = k; n := coalesce(n, 0) + 1;
  insert into ridesafe.locks values (k, n, case when n >= 5 then now() + interval '15 minutes' end) on conflict (key) do update set fails = excluded.fails, until = excluded.until; end $$;
create function ridesafe.pin(p text) returns text language plpgsql volatile set search_path = '' as $$ begin
  if coalesce(p, '') !~ '^[0-9]{6}$' or p ~ '^(.)\1{5}$' or p in ('123456','654321','123123','112233') then raise exception 'weak_pin'; end if; return extensions.crypt(p, extensions.gen_salt('bf', 8)); end $$;
create function ridesafe.note(w text) returns void language sql volatile set search_path = '' as $$ insert into ridesafe.log (who, what) values (coalesce((select email from auth.users where id = auth.uid()), '?'), left(w, 200)) $$;
create function ridesafe.clean_docs(d jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, jsonb_build_object('link', d->k->>'link', 'qr', coalesce(d->k->'qr' = 'true', false), 'police', coalesce(d->k->'police' = 'true', false))), '{}')
  from unnest(array['licence','rc','insurance','pollution','other']) k where jsonb_typeof(d->k) = 'object' and length(d->k->>'link') <= 400 and d->k->>'link' ~ '^https://(drive|docs)\.google\.com/[A-Za-z0-9/_?=&.%#+-]+$' $$;
create function ridesafe.docs_for(d jsonb, who text) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', k, 'link', d->'docs'->k->>'link') order by n), '[]') from unnest(array['licence','rc','insurance','pollution','other']) with ordinality t(k, n) where d->'docs'->k->who = 'true' $$;

create or replace function ridesafe.check_data(d jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
begin
  if d is null or jsonb_typeof(d) <> 'object' or octet_length(d::text) > 250000 then raise exception 'bad_details'; end if;
  if coalesce(trim(d->>'name'),'') = '' or coalesce(trim(d->>'plate'),'') = '' or coalesce(d->>'mobile','') !~ '^[6-9][0-9]{9}$'
     or jsonb_typeof(d->'contacts') is distinct from 'array' or jsonb_array_length(d->'contacts') not between 1 and 5
     or jsonb_typeof(d->'privacy') is distinct from 'object' then raise exception 'bad_details'; end if;
  if d ? 'photo' and coalesce(d->>'photo','') !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then d := d - 'photo'; end if;
  return (d - array['code','planEnds','joined','hasPin','policeCode','docViews','docsLink']) || jsonb_build_object('docs', ridesafe.clean_docs(d->'docs'));
end $$;

create or replace function ridesafe.mine(r ridesafe.riders) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('rider', r.data || jsonb_build_object('code', r.code, 'planEnds', coalesce(r.plan_ends::text, ''), 'joined', r.joined, 'hasPin', r.pin_hash is not null, 'policeCode', r.police_code,
      'docViews', coalesce((select jsonb_agg(jsonb_build_object('name', v.name, 'badge', v.badge, 'at', v.at) order by v.at desc) from (select * from ridesafe.doc_views where rider_id = r.id order by at desc limit 20) v), '[]')),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'kind', o.kind, 'address', o.address, 'items', o.items, 'total', o.total, 'status', o.status, 'payRef', o.pay_ref, 'tracking', o.tracking,
      'at', (o.created_at at time zone 'Asia/Kolkata')::date) order by o.created_at desc) from ridesafe.orders o where o.rider_id = r.id), '[]'::jsonb)) $$;

create function public.sign_up(p_key text, p_pin text, p_data jsonb, p_lead uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; d jsonb := ridesafe.check_data(p_data); h text := ridesafe.pin(p_pin);
begin
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'bad_key'; end if;
  if (select count(*) from ridesafe.riders where created_at > now() - interval '1 hour') >= 200 then raise exception 'too_busy'; end if;
  begin insert into ridesafe.riders (code, data, joined, pin_hash) values (ridesafe.new_code(), d, ridesafe.today(), h) returning * into r; exception when unique_violation then raise exception 'mobile_used'; end;
  insert into ridesafe.sessions (key_hash, rider_id) values (ridesafe.hash(p_key), r.id);
  delete from ridesafe.leads where id = p_lead or data->>'mobile' = d->>'mobile'; return ridesafe.mine(r);
end $$;

create function public.login(p_mobile text, p_pin text, p_key text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; k text := 'login:' || coalesce(p_mobile, '');
begin
  if coalesce(p_key, '') !~ '^[A-Za-z0-9_-]{43}$' or coalesce(p_mobile, '') !~ '^[6-9][0-9]{9}$' then raise exception 'bad_details'; end if;
  if ridesafe.locked(k) then return '{"error":"locked"}'; end if;
  select * into r from ridesafe.riders where data->>'mobile' = p_mobile;
  if extensions.crypt(coalesce(p_pin, ''), coalesce(r.pin_hash, '$2a$08$abcdefghijklmnopqrstuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuu')) is distinct from r.pin_hash or r.pin_hash is null then perform ridesafe.miss(k); return '{"error":"wrong"}'; end if;
  delete from ridesafe.locks where key = k; insert into ridesafe.sessions (key_hash, rider_id) values (ridesafe.hash(p_key), r.id); return ridesafe.mine(r);
end $$;

create function public.set_pin(p_key text, p_old text, p_new text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key); k text;
begin
  if r.id is null then raise exception 'not_found'; end if; k := 'login:' || (r.data->>'mobile');
  if r.pin_hash is not null then
    if ridesafe.locked(k) then return '{"error":"locked"}'; end if;
    if extensions.crypt(coalesce(p_old, ''), r.pin_hash) <> r.pin_hash then perform ridesafe.miss(k); return '{"error":"wrong"}'; end if;
  end if;
  update ridesafe.riders set pin_hash = ridesafe.pin(p_new) where id = r.id returning * into r; return ridesafe.mine(r);
end $$;

create function public.logout(p_key text) returns void language sql security definer set search_path = '' as $$ delete from ridesafe.sessions where key_hash = ridesafe.hash(p_key) $$;

create or replace function public.save_rider(p_key text, p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key); d jsonb := ridesafe.check_data(p_data);
begin
  if r.id is null then raise exception 'not_found'; end if;
  begin update ridesafe.riders set data = d, updated_at = now() where id = r.id returning * into r; exception when unique_violation then raise exception 'mobile_used'; end;
  return ridesafe.mine(r);
end $$;
create or replace function public.my_rider(p_key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key); begin if r.id is null then return null; end if; return ridesafe.mine(r); end $$;
create or replace function public.replace_code(p_key text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key); begin if r.id is null then raise exception 'not_found'; end if;
  update ridesafe.riders set code = ridesafe.new_code(), data = data || '{"stopped":false}'::jsonb, updated_at = now() where id = r.id returning * into r; return ridesafe.mine(r); end $$;
create function public.new_police_code(p_key text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key); begin if r.id is null then raise exception 'not_found'; end if;
  update ridesafe.riders set police_code = ridesafe.six() where id = r.id returning * into r; return ridesafe.mine(r); end $$;
create or replace function public.delete_rider(p_key text) returns boolean language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key); begin delete from ridesafe.riders where id = r.id; return found; end $$;

-- The price always comes from the settings here, never from the phone.
create function ridesafe.make_order(r ridesafe.riders, p_kind text, p_qty jsonb, p_address text) returns text language plpgsql volatile set search_path = '' as $$
declare s jsonb; q jsonb := '{}'; k text; n int; t int := 0; names text[] := '{}'; a text := trim(coalesce(p_address, '')); i text;
begin
  select data into s from ridesafe.settings;
  if p_kind not in ('plan','renew','stickers') or p_kind is null then raise exception 'bad_details'; end if;
  if p_kind <> 'renew' and length(a) not between 8 and 300 then raise exception 'bad_address'; end if;
  if p_kind = 'plan' and r.plan_ends is not null or p_kind = 'renew' and r.plan_ends is null then raise exception 'bad_details'; end if;
  if p_kind <> 'stickers' then
    update ridesafe.orders set address = a where rider_id = r.id and kind = p_kind and status = 'To pay' returning id into i; if i is not null then return i; end if;
  end if;
  if p_kind = 'plan' then t := (s#>>'{prices,plan}')::int; q := case when r.data->>'kind' = 'car' then '{"car":2}'::jsonb else '{"helmet":1,"bike":1}'::jsonb end;
    names := array['First year', case when r.data->>'kind' = 'car' then '2 car stickers' else '1 helmet and 1 bike sticker' end];
  elsif p_kind = 'renew' then t := (s#>>'{prices,renew}')::int; names := array['Renewal for 1 year'];
  else
    foreach k in array array['helmet','bike','car','small'] loop
      n := case when p_qty->>k ~ '^[0-9]{1,2}$' then (p_qty->>k)::int else 0 end; if n > 50 then raise exception 'bad_details'; end if;
      if n > 0 then q := q || jsonb_build_object(k, n); t := t + n * (s->'prices'->>k)::int; names := names || (n || ' × ' || case k when 'small' then 'Set of 5 small' else initcap(k) || ' sticker' end); end if;
    end loop;
    if q = '{}'::jsonb then raise exception 'bad_details'; end if;
  end if;
  insert into ridesafe.orders (id, rider_id, kind, qty, items, total, address) values ('RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)), r.id, p_kind, q, array_to_string(names, ', '), t, a) returning id into i; return i;
end $$;
create or replace function public.place_order(p_key text, p_kind text, p_qty jsonb, p_address text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key);
begin
  if r.id is null then raise exception 'not_found'; end if;
  if (select data->'open' from ridesafe.settings) is distinct from 'true'::jsonb then raise exception 'closed'; end if;
  if (select count(*) from ridesafe.orders where rider_id = r.id and created_at > now() - interval '1 day') >= 10 then raise exception 'too_busy'; end if;
  perform ridesafe.make_order(r, p_kind, p_qty, p_address); return ridesafe.mine(r);
end $$;
create or replace function public.pay_ref(p_key text, p_id text, p_ref text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key); x text := upper(regexp_replace(coalesce(p_ref, ''), '\s', '', 'g'));
begin
  if r.id is null then raise exception 'not_found'; end if; if x !~ '^[A-Z0-9]{8,35}$' then raise exception 'bad_ref'; end if;
  update ridesafe.orders set pay_ref = x where id = p_id and rider_id = r.id and status = 'To pay'; if not found then raise exception 'not_found'; end if; return ridesafe.mine(r);
end $$;

-- Someone started to sign up. Only name, number, plate and vehicle are kept, for 90 days.
create function public.save_lead(p_id uuid, p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m text := p_data->>'mobile'; d jsonb;
begin
  if p_id is null or coalesce(m, '') !~ '^[6-9][0-9]{9}$' or coalesce(trim(p_data->>'name'), '') = '' then raise exception 'bad_details'; end if;
  if exists (select 1 from ridesafe.riders where data->>'mobile' = m) then return '{"used":true}'; end if;
  delete from ridesafe.leads where updated_at < now() - interval '90 days' or (data->>'mobile' = m and id <> p_id);
  if (select count(*) from ridesafe.leads where created_at > now() - interval '1 hour') >= 200 then return '{"used":false}'; end if;
  d := jsonb_build_object('name', left(trim(p_data->>'name'), 60), 'mobile', m, 'plate', left(coalesce(p_data->>'plate', ''), 14), 'vehicle', left(coalesce(p_data->>'vehicle', ''), 80), 'step', left(coalesce(p_data->>'step', ''), 40));
  insert into ridesafe.leads (id, data) values (p_id, d) on conflict (id) do update set data = excluded.data, updated_at = now(); return '{"used":false}';
end $$;

-- What a stranger gets after a scan. Hidden fields never leave the database.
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
    'docs', case when extra then ridesafe.docs_for(d, 'qr') else '[]' end, 'police', extra and ridesafe.docs_for(d, 'police') <> '[]',
    'ended', ended, 'stolen', coalesce(d->'stolen' = 'true', false), 'stopped', not live);
end $$;

-- Police open documents with the owner's 6-digit police code. Each opening is recorded and shown to the owner.
create function public.police_docs(p_code text, p_pin text, p_name text, p_badge text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; k text;
begin
  select * into r from ridesafe.riders where code = upper(p_code); if not found then raise exception 'not_found'; end if; k := 'police:' || r.id;
  if r.data->'stopped' = 'true' or r.plan_ends is null or r.plan_ends < ridesafe.today() then return '{"error":"none"}'; end if;
  if length(trim(coalesce(p_name, ''))) not between 2 and 60 or length(trim(coalesce(p_badge, ''))) not between 2 and 80 then raise exception 'bad_details'; end if;
  if ridesafe.locked(k) then return '{"error":"locked"}'; end if;
  if p_pin is distinct from r.police_code then perform ridesafe.miss(k); return '{"error":"wrong"}'; end if;
  delete from ridesafe.locks where key = k; insert into ridesafe.doc_views (rider_id, name, badge) values (r.id, trim(p_name), trim(p_badge));
  return jsonb_build_object('docs', ridesafe.docs_for(r.data, 'police'));
end $$;

-- Admin. Every function checks the signed-in Google account first.
create or replace function public.admin_data() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'riders', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'code', r.code, 'name', r.data->>'name', 'mobile', r.data->>'mobile', 'plate', r.data->>'plate', 'kind', r.data->>'kind',
        'vehicle', concat_ws(', ', nullif(trim(concat_ws(' ', r.data->>'brand', r.data->>'model')), ''), nullif(r.data->>'colour', '')), 'area', r.data->>'area', 'address', r.data->>'address', 'joined', r.joined, 'ends', coalesce(r.plan_ends::text, ''),
        'stopped', coalesce(r.data->'stopped' = 'true', false), 'stolen', coalesce(r.data->'stolen' = 'true', false), 'scans', (select count(*) from ridesafe.scans s where s.rider_id = r.id)) order by r.created_at desc)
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
create function public.admin_rider(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  select * into r from ridesafe.riders where id = p_id; if not found then raise exception 'not_found'; end if; perform ridesafe.note('Opened ' || (r.data->>'name') || ', ' || (r.data->>'plate')); return ridesafe.mine(r)->'rider'; end $$;
-- Adds an owner when p_id is empty. A new PIN also logs the owner out of every phone.
create function public.admin_save_rider(p_id uuid, p_data jsonb, p_ends text, p_pin text) returns uuid language plpgsql security definer set search_path = '' as $$
declare d jsonb; e date := nullif(p_ends, '')::date; i uuid := p_id; h text;
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if; d := ridesafe.check_data(p_data); if coalesce(p_pin, '') <> '' then h := ridesafe.pin(p_pin); end if;
  begin
    if i is null then insert into ridesafe.riders (code, data, joined, plan_ends, pin_hash) values (ridesafe.new_code(), d, ridesafe.today(), e, h) returning id into i; delete from ridesafe.leads where data->>'mobile' = d->>'mobile';
    else update ridesafe.riders set data = d, plan_ends = e, pin_hash = coalesce(h, pin_hash), updated_at = now() where id = i; if not found then raise exception 'not_found'; end if; end if;
  exception when unique_violation then raise exception 'mobile_used'; end;
  if h is not null then delete from ridesafe.sessions where rider_id = i; delete from ridesafe.locks where key = 'login:' || (d->>'mobile'); end if;
  perform ridesafe.note(case when p_id is null then 'Added ' else 'Changed ' end || (d->>'name') || ', ' || (d->>'plate') || case when h is not null then ', new PIN' else '' end); return i;
end $$;
create function public.admin_new_code(p_id uuid) returns text language plpgsql security definer set search_path = '' as $$
declare c text; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  update ridesafe.riders set code = ridesafe.new_code() where id = p_id returning code into c; perform ridesafe.note('New sticker code ' || c); return c; end $$;
create function public.admin_delete(p_kind text, p_id text) returns boolean language plpgsql security definer set search_path = '' as $$
declare w text; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  if p_kind = 'rider' then delete from ridesafe.riders where id = p_id::uuid returning data->>'plate' into w; elsif p_kind = 'order' then delete from ridesafe.orders where id = p_id returning id into w; elsif p_kind = 'lead' then delete from ridesafe.leads where id = p_id::uuid returning 'sign-up' into w; end if;
  if w is null then return false; end if; perform ridesafe.note('Deleted ' || case p_kind when 'rider' then 'owner ' when 'order' then 'order ' else 'unfinished ' end || w); return true; end $$;
create function public.admin_lead(p_id uuid, p_status text) returns boolean language plpgsql security definer set search_path = '' as $$
begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if; update ridesafe.leads set status = p_status where id = p_id; return found; end $$;
create function public.admin_order_edit(p_id text, p_address text, p_total integer) returns boolean language plpgsql security definer set search_path = '' as $$
begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if; if p_total is null or p_total not between 0 and 100000 or length(coalesce(p_address, '')) > 300 then raise exception 'bad_details'; end if;
  update ridesafe.orders set address = trim(coalesce(p_address, '')), total = p_total where id = p_id; if not found then return false; end if; perform ridesafe.note('Changed order ' || p_id); return true; end $$;
create function public.admin_new_order(p_id uuid, p_kind text, p_qty jsonb, p_address text) returns text language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; i text; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  select * into r from ridesafe.riders where id = p_id; if not found then raise exception 'not_found'; end if; i := ridesafe.make_order(r, p_kind, p_qty, p_address); perform ridesafe.note('Added order ' || i); return i; end $$;
-- The brands and models shown at sign-up. Empty means the built-in list.
create function public.admin_catalog(p_data jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  if p_data is not null and jsonb_typeof(p_data) <> 'null' and (octet_length(p_data::text) > 60000 or jsonb_typeof(p_data->'bike') is distinct from 'object' or jsonb_typeof(p_data->'car') is distinct from 'object') then raise exception 'bad_details'; end if;
  update ridesafe.settings set data = data || jsonb_build_object('catalog', p_data), updated_at = now(); perform ridesafe.note('Changed the vehicle list'); return true; end $$;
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
    'whatsapp', coalesce(p_data->>'whatsapp', ''), 'email', left(trim(coalesce(p_data->>'email','')), 80), 'promo', left(trim(coalesce(p_data->>'promo','')), 120), 'prices', pr);
  if d->'open' = 'true' and (d->>'upi' = '' or d->>'payee' = '' or d->>'whatsapp' = '' or d->>'business' = '') then raise exception 'need_details'; end if;
  update ridesafe.settings set data = data || d, updated_at = now() returning data into d; perform ridesafe.note('Changed shop settings'); return d;
end $$;

revoke execute on all functions in schema ridesafe from public, anon, authenticated;
revoke execute on function public.sign_up(text,text,jsonb,uuid), public.login(text,text,text), public.set_pin(text,text,text), public.logout(text), public.new_police_code(text), public.save_lead(uuid,jsonb), public.police_docs(text,text,text,text) from public;
grant execute on function public.sign_up(text,text,jsonb,uuid), public.login(text,text,text), public.set_pin(text,text,text), public.logout(text), public.new_police_code(text), public.save_lead(uuid,jsonb), public.police_docs(text,text,text,text) to anon;
revoke execute on function public.admin_rider(uuid), public.admin_save_rider(uuid,jsonb,text,text), public.admin_new_code(uuid), public.admin_delete(text,text), public.admin_lead(uuid,text), public.admin_order_edit(text,text,integer), public.admin_new_order(uuid,text,jsonb,text), public.admin_catalog(jsonb) from public, anon;
grant execute on function public.admin_rider(uuid), public.admin_save_rider(uuid,jsonb,text,text), public.admin_new_code(uuid), public.admin_delete(text,text), public.admin_lead(uuid,text), public.admin_order_edit(text,text,integer), public.admin_new_order(uuid,text,jsonb,text), public.admin_catalog(jsonb) to authenticated;
