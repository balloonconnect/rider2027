-- One common QR for every sticker, photos and voice notes from helpers, and documents that work before a plan starts.
create table ridesafe.notes (token text primary key, rider_id uuid not null references ridesafe.riders(id) on delete cascade, body text not null default '', photo text, voice text, at timestamptz not null default now());
create index notes_rider on ridesafe.notes (rider_id, at desc);
create table ridesafe.hits (key text primary key, n int not null, since timestamptz not null);
create table ridesafe.salt (id boolean primary key default true check (id), v text not null default gen_random_uuid()::text);
insert into ridesafe.salt default values;
alter table ridesafe.notes enable row level security; alter table ridesafe.hits enable row level security; alter table ridesafe.salt enable row level security;
revoke all on ridesafe.notes, ridesafe.hits, ridesafe.salt from public, anon, authenticated;
create function ridesafe.norm_plate(p text) returns text language sql immutable set search_path = '' as $$ select upper(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9]', '', 'g')) $$;
create index riders_plate on ridesafe.riders (ridesafe.norm_plate(data->>'plate'));
-- A scrambled network address, only used to slow down misuse. It is deleted after an hour.
create function ridesafe.caller() returns text language sql stable set search_path = '' as $$
  select encode(sha256(convert_to((select v from ridesafe.salt where id) || coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), 'none'), 'UTF8')), 'hex') from (select nullif(current_setting('request.headers', true), '')::jsonb h) x $$;
create function ridesafe.over(k text, most int, mins int) returns boolean language plpgsql volatile set search_path = '' as $$ declare c int; begin
  insert into ridesafe.hits as t values (k, 1, now()) on conflict (key) do update set n = case when t.since < now() - make_interval(mins => mins) then 1 else t.n + 1 end, since = case when t.since < now() - make_interval(mins => mins) then now() else t.since end returning n into c; return c > most; end $$;
create function ridesafe.tidy() returns void language sql volatile set search_path = '' as $$
  delete from ridesafe.hits where since < now() - interval '1 hour'; delete from ridesafe.notes where at < now() - interval '7 days'; delete from ridesafe.leads where updated_at < now() - interval '90 days' $$;

create or replace function ridesafe.check_data(d jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
begin
  if d is null or jsonb_typeof(d) <> 'object' or octet_length(d::text) > 250000 then raise exception 'bad_details'; end if;
  if coalesce(trim(d->>'name'),'') = '' or coalesce(trim(d->>'plate'),'') = '' or coalesce(d->>'mobile','') !~ '^[6-9][0-9]{9}$'
     or jsonb_typeof(d->'contacts') is distinct from 'array' or jsonb_array_length(d->'contacts') not between 1 and 5
     or jsonb_typeof(d->'privacy') is distinct from 'object' then raise exception 'bad_details'; end if;
  if d ? 'photo' and coalesce(d->>'photo','') !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then d := d - 'photo'; end if;
  return (d - array['code','planEnds','joined','hasPin','policeCode','docViews','docsLink','notes']) || jsonb_build_object('docs', ridesafe.clean_docs(d->'docs'));
end $$;

create or replace function ridesafe.mine(r ridesafe.riders) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('rider', r.data || jsonb_build_object('code', r.code, 'planEnds', coalesce(r.plan_ends::text, ''), 'joined', r.joined, 'hasPin', r.pin_hash is not null, 'policeCode', r.police_code,
      'docViews', coalesce((select jsonb_agg(jsonb_build_object('name', v.name, 'badge', v.badge, 'at', v.at) order by v.at desc) from (select * from ridesafe.doc_views where rider_id = r.id order by at desc limit 20) v), '[]'),
      'notes', coalesce((select jsonb_agg(jsonb_build_object('token', x.token, 'at', x.at, 'text', x.body, 'photo', x.photo is not null, 'voice', x.voice is not null) order by x.at desc) from (select * from ridesafe.notes where rider_id = r.id and at > now() - interval '7 days' order by at desc limit 20) x), '[]')),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'kind', o.kind, 'address', o.address, 'items', o.items, 'total', o.total, 'status', o.status, 'payRef', o.pay_ref, 'tracking', o.tracking,
      'at', (o.created_at at time zone 'Asia/Kolkata')::date) order by o.created_at desc) from ridesafe.orders o where o.rider_id = r.id), '[]'::jsonb)) $$;

create or replace function public.scan(p_code text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r ridesafe.riders; d jsonb; p jsonb; live boolean; extra boolean; ended boolean; first text;
begin
  select * into r from ridesafe.riders where code = upper(p_code); if not found then return null; end if;
  d := r.data; p := d->'privacy'; ended := coalesce(r.plan_ends < ridesafe.today(), false);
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
  if r.data->'stopped' = 'true' or r.plan_ends < ridesafe.today() then return '{"error":"none"}'; end if;
  if length(trim(coalesce(p_name, ''))) not between 2 and 60 or length(trim(coalesce(p_badge, ''))) not between 2 and 80 then raise exception 'bad_details'; end if;
  if ridesafe.locked(k) then return '{"error":"locked"}'; end if;
  if p_pin is distinct from r.police_code then perform ridesafe.miss(k); return '{"error":"wrong"}'; end if;
  delete from ridesafe.locks where key = k; insert into ridesafe.doc_views (rider_id, name, badge) values (r.id, trim(p_name), trim(p_badge));
  return jsonb_build_object('docs', ridesafe.docs_for(r.data, 'police'));
end $$;

-- The common QR: a helper types the number plate. Owners can turn this off.
create function public.find_plate(p_plate text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare q text := ridesafe.norm_plate(p_plate);
begin
  perform ridesafe.tidy();
  if length(q) not between 5 and 12 then return '[]'; end if;
  if ridesafe.over('find:' || ridesafe.caller(), 30, 10) then return '{"error":"busy"}'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('code', x.code, 'first', split_part(trim(x.data->>'name'), ' ', 1), 'vehicle', concat_ws(' ', x.data->>'brand', x.data->>'model')) order by x.created_at)
    from (select * from ridesafe.riders r where ridesafe.norm_plate(r.data->>'plate') = q and (r.data->'privacy'->'plate') is distinct from 'false'::jsonb order by r.created_at limit 5) x), '[]');
end $$;

-- A photo or voice note from a helper. Kept for 7 days behind a long random link.
create function public.send_note(p_code text, p_text text, p_photo text, p_voice text) returns text language plpgsql volatile security definer set search_path = '' as $$
declare r ridesafe.riders; k text := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
begin
  perform ridesafe.tidy();
  select * into r from ridesafe.riders where code = upper(p_code); if not found or r.data->'stopped' = 'true' then raise exception 'not_found'; end if;
  if p_photo is null and p_voice is null or length(coalesce(p_text, '')) > 300 or length(p_photo) > 700000 or length(p_voice) > 1500000 then raise exception 'bad_details'; end if;
  if p_photo is not null and p_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' or p_voice is not null and p_voice !~ '^data:audio/(mp4|webm|ogg|aac|mpeg);base64,[A-Za-z0-9+/=]+$' then raise exception 'bad_details'; end if;
  if ridesafe.over('note:' || ridesafe.caller(), 12, 60) or (select count(*) from ridesafe.notes where rider_id = r.id and at > now() - interval '1 day') >= 30
     or (select coalesce(sum(coalesce(length(photo), 0) + coalesce(length(voice), 0)), 0) from ridesafe.notes) > 200000000 then raise exception 'too_busy'; end if;
  insert into ridesafe.notes (token, rider_id, body, photo, voice) values (k, r.id, trim(coalesce(p_text, '')), p_photo, p_voice); return k;
end $$;
create function public.get_note(p_token text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('text', n.body, 'photo', n.photo, 'voice', n.voice, 'at', n.at, 'first', split_part(trim(r.data->>'name'), ' ', 1), 'plate', r.data->>'plate') from ridesafe.notes n join ridesafe.riders r on r.id = n.rider_id where n.token = p_token and n.at > now() - interval '7 days' $$;
create function public.delete_note(p_key text, p_token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key); begin if r.id is null then raise exception 'not_found'; end if; delete from ridesafe.notes where token = p_token and rider_id = r.id; return ridesafe.mine(r); end $$;

revoke execute on all functions in schema ridesafe from public, anon, authenticated;
revoke execute on function public.find_plate(text), public.send_note(text,text,text,text), public.get_note(text), public.delete_note(text,text) from public;
grant execute on function public.find_plate(text), public.send_note(text,text,text,text), public.get_note(text), public.delete_note(text,text) to anon, authenticated;
do $x$ begin if exists (select 1 from pg_available_extensions where name = 'pg_cron') then execute 'create extension if not exists pg_cron'; perform cron.schedule('ridesafe-tidy', '17 * * * *', 'select ridesafe.tidy()'); end if; end $x$;
