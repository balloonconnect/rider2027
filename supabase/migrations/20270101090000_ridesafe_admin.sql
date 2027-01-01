-- Who may open the admin. Add emails here by hand; they are never readable from the web.
create table ridesafe.admins (email text primary key check (email = lower(email)), added_at timestamptz not null default now());
create table ridesafe.scans (id bigint generated always as identity primary key, rider_id uuid not null references ridesafe.riders(id) on delete cascade, at timestamptz not null default now());
create index scans_rider on ridesafe.scans (rider_id, at desc);
create index scans_at on ridesafe.scans (at desc);
alter table ridesafe.admins enable row level security;
alter table ridesafe.scans enable row level security;
revoke all on ridesafe.admins, ridesafe.scans from public, anon, authenticated;

-- True only for a listed email that Google itself confirmed, in a session started with Google.
create function ridesafe.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join auth.identities i on i.user_id = u.id and i.provider = 'google'
    join ridesafe.admins a on a.email = lower(i.identity_data->>'email') and a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null and i.identity_data->>'email_verified' = 'true'
  ) and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt()->'amr') = 'array' then auth.jwt()->'amr' else '[]'::jsonb end) m where m->>'method' = 'oauth') $$;
revoke execute on function ridesafe.is_admin() from public, anon, authenticated;

-- Medical details, family contacts and insurance are left out on purpose.
create function public.admin_data() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'riders', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'code', r.code, 'name', r.data->>'name', 'mobile', r.data->>'mobile', 'plate', r.data->>'plate',
        'vehicle', concat_ws(', ', nullif(trim(concat_ws(' ', r.data->>'brand', r.data->>'model')), ''), nullif(r.data->>'colour', '')), 'area', r.data->>'area', 'joined', r.joined, 'ends', r.plan_ends,
        'stopped', coalesce(r.data->'stopped' = 'true', false), 'stolen', coalesce(r.data->'stolen' = 'true', false), 'scans', (select count(*) from ridesafe.scans s where s.rider_id = r.id)) order by r.created_at desc)
      from (select * from ridesafe.riders order by created_at desc limit 500) r), '[]'::jsonb),
    'rider_count', (select count(*) from ridesafe.riders),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', r.data->>'name', 'plate', r.data->>'plate', 'address', o.address, 'items', o.items, 'total', o.total, 'status', o.status, 'at', (o.created_at at time zone 'Asia/Kolkata')::date) order by o.created_at desc)
      from (select * from ridesafe.orders order by created_at desc limit 500) o join ridesafe.riders r on r.id = o.rider_id), '[]'::jsonb),
    'scans', coalesce((select jsonb_agg(jsonb_build_object('at', s.at, 'name', r.data->>'name', 'plate', r.data->>'plate', 'code', r.code) order by s.at desc)
      from (select * from ridesafe.scans order by at desc limit 200) s join ridesafe.riders r on r.id = s.rider_id), '[]'::jsonb),
    'admins', (select jsonb_agg(a.email order by a.added_at) from ridesafe.admins a));
end $$;

create function public.admin_order_status(p_id text, p_status text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  update ridesafe.orders set status = p_status where id = p_id; return found;
end $$;

create function public.admin_stop(p_id uuid, p_stopped boolean) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  update ridesafe.riders set data = data || jsonb_build_object('stopped', coalesce(p_stopped, false)), updated_at = now() where id = p_id; return found;
end $$;

revoke execute on function public.admin_data(), public.admin_order_status(text,text), public.admin_stop(uuid,boolean) from public, anon;
grant execute on function public.admin_data(), public.admin_order_status(text,text), public.admin_stop(uuid,boolean) to authenticated;

-- Counts a scan, at most once a minute for each rider. Called separately so it can never slow down or break the emergency page.
create function public.count_scan(p_code text) returns void language plpgsql security definer set search_path = '' as $$
declare rid uuid;
begin
  select id into rid from ridesafe.riders where code = upper(p_code);
  if rid is not null and not exists (select 1 from ridesafe.scans where rider_id = rid and at > now() - interval '1 minute') then insert into ridesafe.scans (rider_id) values (rid); end if;
end $$;
revoke execute on function public.count_scan(text) from public, authenticated;
grant execute on function public.count_scan(text) to anon;
