-- RideSafe database. Run once in an empty Supabase project.
-- Tables live in the private schema "rs". The website can reach them only through the rs_* functions below.
create extension if not exists pgcrypto with schema extensions;
create schema rs;
revoke all on schema rs from public, anon, authenticated;

create table rs.riders (
  id uuid primary key default gen_random_uuid(), key_hash bytea not null unique, code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  data jsonb not null, joined date not null, plan_ends date not null, updated timestamptz not null default now());
create table rs.orders (
  id text primary key, rider uuid not null references rs.riders on delete cascade, address text not null, items text not null, total int not null,
  status text not null default 'New' check (status in ('New','Printing','Posted','Delivered')), at timestamptz not null default now());
create index on rs.orders (rider);
create table rs.scans (id bigint generated always as identity primary key, rider uuid not null references rs.riders on delete cascade, kind text not null, what text not null, at timestamptz not null default now());
create index on rs.scans (rider); create index on rs.scans (at);
create table rs.admin (one boolean primary key default true check (one), pass text, setup_hash bytea, setup_until timestamptz);
insert into rs.admin default values;
create table rs.sessions (token_hash bytea primary key, until timestamptz not null);
create table rs.hits (who text not null, slot timestamptz not null, n int not null default 1, primary key (who, slot));
alter table rs.riders enable row level security; alter table rs.orders enable row level security; alter table rs.scans enable row level security;
alter table rs.admin enable row level security; alter table rs.sessions enable row level security; alter table rs.hits enable row level security;

-- ---------- helpers ----------
create function rs.today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Kolkata')::date $$;
create function rs.h(t text) returns bytea language sql immutable set search_path = '' as $$ select extensions.digest(t, 'sha256') $$;
create function rs.caller() returns text language plpgsql stable set search_path = '' as $$
declare j json; begin
  j := nullif(current_setting('request.headers', true), '')::json;
  return encode(rs.h(coalesce(j->>'cf-connecting-ip', split_part(coalesce(j->>'x-forwarded-for', ''), ',', 1))), 'hex');
exception when others then return 'none'; end $$;
-- Counts uses in a time window and stops when there are too many.
create function rs.limit_to(what text, most int, every interval) returns void language plpgsql set search_path = '' as $$
declare c int; begin
  insert into rs.hits as x (who, slot) values (what, date_bin(every, now(), '2026-01-01')) on conflict (who, slot) do update set n = x.n + 1 returning n into c;
  if random() < 0.01 then delete from rs.hits where slot < now() - interval '2 days'; delete from rs.scans where at < now() - interval '90 days'; delete from rs.sessions where until < now(); end if;
  if c > most then raise exception 'too many tries'; end if;
end $$;
create function rs.new_code() returns text language plpgsql set search_path = '' as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea; c text; begin
  loop b := extensions.gen_random_bytes(6); c := '';
    for i in 0..5 loop c := c || substr(a, get_byte(b, i) % 32 + 1, 1); end loop;
    exit when c <> '7K4P2M' and not exists (select 1 from rs.riders where code = c);
  end loop; return c; end $$;
-- Keeps only the fields the app knows, and refuses anything oversized.
create function rs.clean(d jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare o jsonb; k text; begin
  if d is null or jsonb_typeof(d) <> 'object' or length(d::text) > 200000 then raise exception 'bad details'; end if;
  select coalesce(jsonb_object_agg(key, value), '{}') into o from jsonb_each(d) where key in ('name','photo','mobile','email','instagram','facebook','link','area','address','plate','kind','brand','model','colour','theme','insurer','insuranceEnds','pollutionEnds','contacts','blood','allergies','medicines','conditions','health','privacy','docsLink','service','stickerColour','words','stopped','stolen');
  foreach k in array array['name','mobile','plate'] loop if coalesce(btrim(o->>k), '') = '' then raise exception 'bad details'; end if; end loop;
  if exists (select 1 from jsonb_each(o) e where jsonb_typeof(e.value) = 'string' and e.key <> 'photo' and length(e.value #>> '{}') > 400) then raise exception 'bad details'; end if;
  if jsonb_typeof(o->'contacts') is distinct from 'array' or jsonb_array_length(o->'contacts') > 5 or jsonb_typeof(o->'privacy') is distinct from 'object' then raise exception 'bad details'; end if;
  if o ? 'photo' and coalesce(o->>'photo', '') !~ '^(data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)?$' then o := o - 'photo'; end if;
  return o; end $$;
create function rs.mine(k text) returns rs.riders language plpgsql stable set search_path = '' as $$
declare r rs.riders; begin
  select * into r from rs.riders where key_hash = rs.h(k); if r.id is null then raise exception 'not found'; end if; return r; end $$;
create function rs.out(r rs.riders) returns jsonb language sql stable set search_path = '' as $$
  select r.data || jsonb_build_object('code', r.code, 'joined', r.joined, 'planEnds', r.plan_ends) $$;
create function rs.orders_of(r uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', d.data->>'name', 'plate', d.data->>'plate', 'address', o.address, 'items', o.items, 'total', o.total, 'status', o.status, 'at', (o.at at time zone 'Asia/Kolkata')::date) order by o.at desc), '[]')
  from rs.orders o join rs.riders d on d.id = o.rider where r is null or o.rider = r $$;
create function rs.add_order(r uuid, o jsonb) returns text language plpgsql set search_path = '' as $$
declare i text; begin
  if (select count(*) from rs.orders where rider = r) >= 50 then raise exception 'too many tries'; end if;
  if coalesce(btrim(o->>'address'), '') = '' or coalesce(btrim(o->>'items'), '') = '' or coalesce((o->>'total')::numeric, -1) not between 0 and 100000 then raise exception 'bad details'; end if;
  loop i := 'RS-' || lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0'); exit when not exists (select 1 from rs.orders where id = i); end loop;
  insert into rs.orders (id, rider, address, items, total) values (i, r, left(o->>'address', 200), left(o->>'items', 200), (o->>'total')::int); return i; end $$;

-- ---------- bikers: k is the secret in their private link ----------
create function public.rs_start(k text, item jsonb, first_order jsonb, wish text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r rs.riders; c text; begin
  perform rs.limit_to('start ' || rs.caller(), 20, '1 hour');
  if k !~ '^[A-Za-z0-9]{32}$' then raise exception 'bad details'; end if;
  c := case when wish ~ '^[A-HJ-NP-Z2-9]{6}$' and wish <> '7K4P2M' and not exists (select 1 from rs.riders where code = wish) then wish else rs.new_code() end;
  insert into rs.riders (key_hash, code, data, joined, plan_ends) values (rs.h(k), c, rs.clean(item), rs.today(), (rs.today() + interval '1 year')::date) returning * into r;
  if first_order is not null then perform rs.add_order(r.id, first_order); end if;
  return jsonb_build_object('rider', rs.out(r), 'orders', rs.orders_of(r.id)); end $$;
create function public.rs_load(k text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r rs.riders; begin
  perform rs.limit_to('load ' || rs.caller(), 600, '10 minutes'); select * into r from rs.riders where key_hash = rs.h(k);
  if r.id is null then return null; end if; return jsonb_build_object('rider', rs.out(r), 'orders', rs.orders_of(r.id)); end $$;
create function public.rs_save(k text, item jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare r rs.riders := rs.mine(k); begin update rs.riders set data = rs.clean(item), updated = now() where id = r.id; end $$;
create function public.rs_order(k text, o jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r rs.riders := rs.mine(k); begin perform rs.add_order(r.id, o); return rs.orders_of(r.id); end $$;
create function public.rs_new_code(k text) returns text language plpgsql security definer set search_path = '' as $$
declare r rs.riders := rs.mine(k); c text := rs.new_code(); begin
  perform rs.limit_to('code ' || r.id, 10, '1 day'); update rs.riders set code = c, data = data || '{"stopped": false}', updated = now() where id = r.id; return c; end $$;
-- TEST ONLY: adds a year without payment. Replace with a paid check before selling.
create function public.rs_renew(k text) returns date language plpgsql security definer set search_path = '' as $$
declare r rs.riders := rs.mine(k); d date; begin
  d := (greatest(r.plan_ends, rs.today()) + interval '1 year')::date; if d > rs.today() + interval '3 years' then raise exception 'too many tries'; end if;
  update rs.riders set plan_ends = d where id = r.id; return d; end $$;
-- Makes a new private link, so an old one that was seen by someone else stops working.
create function public.rs_new_key(k text, n text) returns void language plpgsql security definer set search_path = '' as $$
declare r rs.riders := rs.mine(k); begin if n !~ '^[A-Za-z0-9]{32}$' then raise exception 'bad details'; end if; update rs.riders set key_hash = rs.h(n) where id = r.id; end $$;
create function public.rs_delete(k text) returns void language plpgsql security definer set search_path = '' as $$
declare r rs.riders := rs.mine(k); begin delete from rs.riders where id = r.id; end $$;

-- ---------- anyone who scans: only what the rider allows ever leaves the database ----------
-- Keep these rules the same as publicView() in lib/data.ts.
create function public.rs_public(c text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r rs.riders; d jsonb; p jsonb; ended boolean; extra boolean; live boolean; first text;
begin
  perform rs.limit_to('scan ' || rs.caller(), 300, '10 minutes');
  select * into r from rs.riders where code = upper(c); if r.id is null then return null; end if;
  d := r.data; p := d->'privacy'; live := not coalesce((d->>'stopped')::boolean, false); ended := r.plan_ends < rs.today(); extra := live and not ended; first := split_part(btrim(d->>'name'), ' ', 1);
  return jsonb_build_object('code', r.code, 'first', first, 'name', case when (p->>'fullName')::boolean then d->>'name' else first end, 'photo', case when (p->>'photo')::boolean then d->>'photo' end,
    'plate', d->>'plate', 'vehicle', concat_ws(', ', nullif(btrim(concat_ws(' ', d->>'brand', d->>'model')), ''), nullif(d->>'colour', '')), 'theme', d->>'theme',
    'contacts', case when live and (p->>'family')::boolean then (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(d->'contacts') x where coalesce(x->>'mobile', '') <> '') else '[]' end,
    'blood', case when live and (p->>'blood')::boolean then coalesce(d->>'blood', '') else '' end, 'allergies', case when live and (p->>'allergies')::boolean then coalesce(d->>'allergies', '') else '' end,
    'medicines', case when live and (p->>'medicines')::boolean then coalesce(d->>'medicines', '') else '' end, 'conditions', case when live and (p->>'medicines')::boolean then coalesce(d->>'conditions', '') else '' end,
    'health', case when extra and (p->>'health')::boolean then d->'health' end,
    'mobile', case when extra and ((p->>'mobile')::boolean or (p->>'message')::boolean) then coalesce(d->>'mobile', '') else '' end, 'showMobile', extra and coalesce((p->>'mobile')::boolean, false), 'canMessage', extra and coalesce((p->>'message')::boolean, false),
    'email', case when extra and (p->>'email')::boolean then coalesce(d->>'email', '') else '' end, 'instagram', case when extra and (p->>'social')::boolean then coalesce(d->>'instagram', '') else '' end,
    'facebook', case when extra and (p->>'social')::boolean then coalesce(d->>'facebook', '') else '' end, 'link', case when extra and (p->>'social')::boolean then coalesce(d->>'link', '') else '' end,
    'area', case when extra and (p->>'area')::boolean then coalesce(d->>'area', '') else '' end, 'insuranceEnds', case when extra then coalesce(d->>'insuranceEnds', '') else '' end,
    'ended', ended, 'stolen', coalesce((d->>'stolen')::boolean, false), 'stopped', not live);
end $$;
-- A short note that a sticker was used. No location and nothing about the person who scanned.
create function public.rs_scan(c text, what text) returns void language plpgsql security definer set search_path = '' as $$
declare r uuid; w text := case what when 'open' then 'Opened page' when '112' then 'Tapped Call 112' when 'help' then 'Opened what to do' when 'family' then 'Tapped a family number' when 'location' then 'Sent location to family' when 'message' then 'Wrote to the owner' when 'docs' then 'Asked to see papers' end; begin
  if w is null then return; end if; perform rs.limit_to('note ' || rs.caller(), 120, '10 minutes'); select id into r from rs.riders where code = upper(c);
  if r is not null then insert into rs.scans (rider, kind, what) values (r, case when what in ('112','help','family','location') then 'Emergency' when what in ('message','docs') then 'Message' else 'Look' end, w); end if; end $$;

-- ---------- super admin ----------
create function rs.set_admin(p text) returns void language plpgsql set search_path = '' as $$ begin
  if length(p) < 10 then raise exception 'short'; end if; update rs.admin set pass = extensions.crypt(p, extensions.gen_salt('bf', 11)), setup_hash = null, setup_until = null; delete from rs.sessions; end $$;
-- Run "select rs.setup_link()" in the SQL editor to get a one-time code for /admin#setup=CODE. It works for 2 days.
create function rs.setup_link() returns text language plpgsql set search_path = '' as $$ declare c text := encode(extensions.gen_random_bytes(16), 'hex'); begin update rs.admin set setup_hash = rs.h(c), setup_until = now() + interval '2 days'; return c; end $$;
create function rs.new_session() returns text language plpgsql set search_path = '' as $$ declare t text := encode(extensions.gen_random_bytes(24), 'hex'); begin insert into rs.sessions values (rs.h(t), now() + interval '12 hours'); return t; end $$;
create function public.rs_admin_setup(c text, p text) returns text language plpgsql security definer set search_path = '' as $$ begin
  perform rs.limit_to('admin ' || rs.caller(), 10, '15 minutes');
  if not exists (select 1 from rs.admin where setup_hash = rs.h(c) and setup_until > now()) then return null; end if; perform rs.set_admin(p); return rs.new_session(); end $$;
create function public.rs_admin_login(p text) returns text language plpgsql security definer set search_path = '' as $$ begin
  perform rs.limit_to('admin ' || rs.caller(), 10, '15 minutes'); perform rs.limit_to('admin all', 100, '15 minutes');
  if exists (select 1 from rs.admin where pass is not null and pass = extensions.crypt(p, pass)) then return rs.new_session(); end if; return null; end $$;
create function rs.check_admin(t text) returns void language plpgsql stable set search_path = '' as $$ begin if not exists (select 1 from rs.sessions where token_hash = rs.h(t) and until > now()) then raise exception 'sign in'; end if; end $$;
create function public.rs_admin_load(t text) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform rs.check_admin(t);
  return jsonb_build_object(
    'riders', (select coalesce(jsonb_agg(jsonb_build_object('name', r.data->>'name', 'plate', r.data->>'plate', 'vehicle', concat_ws(', ', nullif(btrim(concat_ws(' ', r.data->>'brand', r.data->>'model')), ''), nullif(r.data->>'colour', '')), 'city', coalesce(r.data->>'area', ''), 'plan', coalesce((select split_part(o.items, ',', 1) from rs.orders o where o.rider = r.id order by o.at limit 1), ''), 'ends', r.plan_ends, 'code', r.code,
      'status', case when (r.data->>'stopped')::boolean then 'Stopped' when r.plan_ends < rs.today() then 'Plan ended' else 'Working' end) order by r.joined desc, r.updated desc), '[]') from rs.riders r),
    'orders', rs.orders_of(null),
    'scans', (select coalesce(jsonb_agg(x), '[]') from (select to_char(s.at at time zone 'Asia/Kolkata', 'FMDD Mon, FMHH12:MI am') as at, r.data->>'plate' as plate, s.what, s.kind from rs.scans s join rs.riders r on r.id = s.rider order by s.at desc limit 200) x)); end $$;
create function public.rs_admin_order(t text, i text, s text) returns void language plpgsql security definer set search_path = '' as $$ begin perform rs.check_admin(t); update rs.orders set status = s where id = i; end $$;
create function public.rs_admin_out(t text) returns void language sql security definer set search_path = '' as $$ delete from rs.sessions where token_hash = rs.h(t) $$;

revoke all on all functions in schema rs from public, anon, authenticated;
do $$ declare f regprocedure; begin for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'rs\_%' loop
  execute format('revoke all on function %s from public, authenticated', f); execute format('grant execute on function %s to anon', f); end loop; end $$;
