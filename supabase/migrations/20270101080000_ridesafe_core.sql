-- Tables live in a schema the web API does not expose. The only way in is the functions below.
create schema if not exists ridesafe;
revoke all on schema ridesafe from public, anon, authenticated;

create table ridesafe.riders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  key_hash text not null unique,
  data jsonb not null,
  joined date not null,
  plan_ends date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index riders_created_at on ridesafe.riders (created_at);
create table ridesafe.orders (
  id text primary key,
  rider_id uuid not null references ridesafe.riders(id) on delete cascade,
  items text not null, total integer not null, address text not null,
  status text not null default 'New' check (status in ('New','Printing','Posted','Delivered')),
  created_at timestamptz not null default now()
);
create index orders_rider on ridesafe.orders (rider_id, created_at desc);
alter table ridesafe.riders enable row level security;
alter table ridesafe.orders enable row level security;
revoke all on all tables in schema ridesafe from public, anon, authenticated;

create function ridesafe.today() returns date language sql stable set search_path = '' as
$$ select (now() at time zone 'Asia/Kolkata')::date $$;

create function ridesafe.hash(k text) returns text language sql immutable set search_path = '' as
$$ select encode(sha256(convert_to(k, 'UTF8')), 'hex') $$;

create function ridesafe.new_code() returns text language plpgsql volatile set search_path = '' as $$
declare a constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea; c text;
begin
  loop
    b := uuid_send(gen_random_uuid()); c := '';
    -- bytes 0-5 of a v4 uuid are fully random
    for i in 0..5 loop c := c || substr(a, (get_byte(b, i) % 32) + 1, 1); end loop;
    exit when c <> '7K4P2M' and not exists (select 1 from ridesafe.riders r where r.code = c);
  end loop;
  return c;
end $$;

create function ridesafe.check_data(d jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
begin
  if d is null or jsonb_typeof(d) <> 'object' or octet_length(d::text) > 200000 then raise exception 'bad_details'; end if;
  if coalesce(trim(d->>'name'),'') = '' or coalesce(trim(d->>'plate'),'') = '' or coalesce(d->>'mobile','') !~ '^[6-9][0-9]{9}$'
     or jsonb_typeof(d->'contacts') is distinct from 'array' or jsonb_array_length(d->'contacts') not between 1 and 5
     or jsonb_typeof(d->'privacy') is distinct from 'object' then raise exception 'bad_details'; end if;
  if d ? 'photo' and coalesce(d->>'photo','') !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then d := d - 'photo'; end if;
  return d - 'code' - 'planEnds' - 'joined';
end $$;

create function ridesafe.mine(r ridesafe.riders) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('rider', r.data || jsonb_build_object('code', r.code, 'planEnds', r.plan_ends, 'joined', r.joined),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', r.data->>'name', 'plate', r.data->>'plate', 'address', o.address, 'items', o.items,
      'total', o.total, 'status', o.status, 'at', (o.created_at at time zone 'Asia/Kolkata')::date) order by o.created_at desc) from ridesafe.orders o where o.rider_id = r.id), '[]'::jsonb)) $$;

-- Saves a rider. The private key is made on the rider's phone; only its hash is kept here.
create function public.save_rider(p_key text, p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; d jsonb := ridesafe.check_data(p_data);
begin
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'bad_key'; end if;
  update ridesafe.riders set data = d, updated_at = now() where key_hash = ridesafe.hash(p_key) returning * into r;
  if not found then
    if (select count(*) from ridesafe.riders where created_at > now() - interval '1 hour') >= 200 then raise exception 'too_busy'; end if;
    insert into ridesafe.riders (code, key_hash, data, joined, plan_ends)
    values (ridesafe.new_code(), ridesafe.hash(p_key), d, ridesafe.today(), (ridesafe.today() + interval '1 year')::date) returning * into r;
  end if;
  return ridesafe.mine(r);
end $$;

create function public.my_rider(p_key text) returns jsonb language sql stable security definer set search_path = '' as
$$ select ridesafe.mine(r) from ridesafe.riders r where r.key_hash = ridesafe.hash(p_key) $$;

create function public.replace_code(p_key text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders;
begin
  update ridesafe.riders set code = ridesafe.new_code(), data = data || '{"stopped":false}'::jsonb, updated_at = now() where key_hash = ridesafe.hash(p_key) returning * into r;
  if not found then raise exception 'not_found'; end if; return ridesafe.mine(r);
end $$;

-- Test only: replace with a paid renewal before launch.
create function public.renew_plan_test(p_key text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders;
begin
  update ridesafe.riders set plan_ends = least((greatest(plan_ends, ridesafe.today()) + interval '1 year')::date, (ridesafe.today() + interval '3 years')::date), updated_at = now() where key_hash = ridesafe.hash(p_key) returning * into r;
  if not found then raise exception 'not_found'; end if; return ridesafe.mine(r);
end $$;

create function public.place_order(p_key text, p_items text, p_total integer, p_address text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders;
begin
  select * into r from ridesafe.riders where key_hash = ridesafe.hash(p_key); if not found then raise exception 'not_found'; end if;
  if coalesce(length(trim(p_items)),0) not between 1 and 300 or coalesce(length(trim(p_address)),0) not between 1 and 300 or p_total is null or p_total not between 0 and 100000 then raise exception 'bad_details'; end if;
  if (select count(*) from ridesafe.orders where rider_id = r.id and created_at > now() - interval '1 day') >= 20 then raise exception 'too_busy'; end if;
  insert into ridesafe.orders (id, rider_id, items, total, address) values ('RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)), r.id, trim(p_items), p_total, trim(p_address));
  return ridesafe.mine(r);
end $$;

create function public.delete_rider(p_key text) returns boolean language plpgsql security definer set search_path = '' as $$
begin delete from ridesafe.riders where key_hash = ridesafe.hash(p_key); return found; end $$;

-- What a stranger gets after a scan. Hidden fields never leave the database.
create function public.scan(p_code text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r ridesafe.riders; d jsonb; p jsonb; live boolean; extra boolean; ended boolean; first text;
begin
  select * into r from ridesafe.riders where code = upper(p_code); if not found then return null; end if;
  d := r.data; p := d->'privacy'; ended := r.plan_ends < ridesafe.today();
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

revoke execute on all functions in schema ridesafe from public, anon, authenticated;
revoke execute on function public.save_rider(text,jsonb), public.my_rider(text), public.replace_code(text), public.renew_plan_test(text), public.place_order(text,text,integer,text), public.delete_rider(text), public.scan(text) from public;
grant execute on function public.save_rider(text,jsonb), public.my_rider(text), public.replace_code(text), public.renew_plan_test(text), public.place_order(text,text,integer,text), public.delete_rider(text), public.scan(text) to anon;
