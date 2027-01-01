-- Privacy-protected contact requests. No OTP, and location is never required.
create table ridesafe.visits (id bigint generated always as identity primary key, rider_id uuid not null references ridesafe.riders(id) on delete cascade, sid text not null, ip text, device text, at timestamptz not null default now());
create index visits_sid on ridesafe.visits (sid, at desc); create index visits_rider on ridesafe.visits (rider_id, at desc); create index visits_ip on ridesafe.visits (ip, at desc);
create table ridesafe.requests (id uuid primary key default gen_random_uuid(), token text not null unique, rider_id uuid not null references ridesafe.riders(id) on delete cascade, qr text not null, name text not null, mobile text not null, reason text not null, message text not null default '',
  lat numeric(9,6), lng numeric(9,6), acc int, consent jsonb not null, sid text not null, ip text, device text, status text not null default 'New' check (status in ('New','Seen','Done','Withdrawn')), told int not null default 0, sent_at timestamptz, at timestamptz not null default now());
create index requests_rider on ridesafe.requests (rider_id, at desc); create index requests_sid on ridesafe.requests (sid, at desc);
create table ridesafe.alerts (id bigint generated always as identity primary key, kind text not null, rider_id uuid references ridesafe.riders(id) on delete cascade, sid text, ip text, detail text not null, open boolean not null default true, at timestamptz not null default now());
create table ridesafe.blocks (id bigint generated always as identity primary key, key text not null, rider_id uuid references ridesafe.riders(id) on delete cascade, until timestamptz not null, why text not null, at timestamptz not null default now());
create index blocks_key on ridesafe.blocks (key);
create table ridesafe.challenges (id uuid primary key default gen_random_uuid(), salt text not null, n int not null, at timestamptz not null default now());
create table ridesafe.family (token text primary key, rider_id uuid not null references ridesafe.riders(id) on delete cascade, mobile text not null, at timestamptz not null default now(), unique (rider_id, mobile));
create table ridesafe.pushes (endpoint text primary key, p256dh text not null, auth text not null, rider_id uuid not null references ridesafe.riders(id) on delete cascade, family text references ridesafe.family(token) on delete cascade, at timestamptz not null default now());
create table ridesafe.server_keys (id boolean primary key default true check (id), hash text not null, url text not null);
do $x$ declare t text; begin foreach t in array array['visits','requests','alerts','blocks','challenges','family','pushes','server_keys'] loop execute format('alter table ridesafe.%I enable row level security', t); execute format('revoke all on ridesafe.%I from public, anon, authenticated', t); end loop; end $x$;
update ridesafe.settings set data = '{"reveal":true,"keepDays":90}'::jsonb || data where id = true;

create function ridesafe.head(k text) returns text language sql stable set search_path = '' as $$ select nullif(current_setting('request.headers', true), '')::jsonb->>k $$;
create function ridesafe.ip() returns text language sql stable set search_path = '' as $$ select left(coalesce(ridesafe.head('cf-connecting-ip'), nullif(split_part(ridesafe.head('x-forwarded-for'), ',', 1), ''), 'unknown'), 60) $$;
-- Only the browser and phone type that every website is told. No device number, no hidden tracking.
create function ridesafe.device() returns text language sql stable set search_path = '' as $$
  select case when u ~ 'Edg' then 'Edge' when u ~ 'SamsungBrowser' then 'Samsung Internet' when u ~ 'OPR|Opera' then 'Opera' when u ~ 'Firefox|FxiOS' then 'Firefox' when u ~ 'Chrome|CriOS' then 'Chrome' when u ~ 'Safari' then 'Safari' else 'Other browser' end || ' on ' ||
    case when u ~ 'iPhone' then 'iPhone' when u ~ 'iPad' then 'iPad' when u ~ 'Android' then 'Android' when u ~ 'Windows' then 'Windows' when u ~ 'Mac OS' then 'Mac' when u ~ 'Linux' then 'Linux' else 'other device' end from (select coalesce(ridesafe.head('user-agent'), '') u) x $$;
create function ridesafe.sid_ok(s text) returns boolean language sql immutable set search_path = '' as $$ select coalesce(s ~ '^[A-Za-z0-9_-]{22}$', false) $$;
create function ridesafe.barred(s text, rid uuid) returns boolean language sql stable set search_path = '' as $$ select exists (select 1 from ridesafe.blocks b where b.until > now() and (b.key = 's:' || s or b.key = 'i:' || ridesafe.ip()) and (b.rider_id is null or b.rider_id = rid)) $$;
create function ridesafe.flag(k text, rid uuid, s text, w text) returns void language sql volatile set search_path = '' as $$
  insert into ridesafe.alerts (kind, rider_id, sid, ip, detail) select k, rid, s, ridesafe.ip(), w where not exists (select 1 from ridesafe.alerts a where a.kind = k and a.sid is not distinct from s and a.rider_id is not distinct from rid and a.at > now() - interval '1 hour') $$;
create or replace function ridesafe.tidy() returns void language sql volatile set search_path = '' as $$
  delete from ridesafe.hits where since < now() - interval '1 hour'; delete from ridesafe.notes where at < now() - interval '7 days'; delete from ridesafe.leads where updated_at < now() - interval '90 days';
  delete from ridesafe.challenges where at < now() - interval '1 hour'; delete from ridesafe.visits where at < now() - interval '30 days'; delete from ridesafe.alerts where at < now() - interval '90 days'; delete from ridesafe.blocks where until < now();
  delete from ridesafe.requests where at < now() - make_interval(days => (select coalesce((data->>'keepDays')::int, 90) from ridesafe.settings where id)); update ridesafe.requests set ip = null, sid = '' where at < now() - interval '30 days' and ip is not null $$;

create or replace function ridesafe.check_data(d jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
begin
  if d is null or jsonb_typeof(d) <> 'object' or octet_length(d::text) > 250000 then raise exception 'bad_details'; end if;
  if coalesce(trim(d->>'name'),'') = '' or coalesce(trim(d->>'plate'),'') = '' or coalesce(d->>'mobile','') !~ '^[6-9][0-9]{9}$'
     or jsonb_typeof(d->'contacts') is distinct from 'array' or jsonb_array_length(d->'contacts') not between 1 and 5
     or jsonb_typeof(d->'privacy') is distinct from 'object' then raise exception 'bad_details'; end if;
  if d ? 'photo' and coalesce(d->>'photo','') !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then d := d - 'photo'; end if;
  return (d - array['code','planEnds','joined','hasPin','policeCode','docViews','docsLink','notes','planOff','newAsks']) || jsonb_build_object('docs', ridesafe.clean_docs(d->'docs'));
end $$;

create or replace function ridesafe.mine(r ridesafe.riders) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('rider', r.data || jsonb_build_object('code', r.code, 'planEnds', coalesce(r.plan_ends::text, ''), 'joined', r.joined, 'planOff', r.paused, 'newAsks', (select count(*) from ridesafe.requests q where q.rider_id = r.id and q.status = 'New'), 'hasPin', r.pin_hash is not null, 'policeCode', r.police_code,
      'docViews', coalesce((select jsonb_agg(jsonb_build_object('name', v.name, 'badge', v.badge, 'at', v.at) order by v.at desc) from (select * from ridesafe.doc_views where rider_id = r.id order by at desc limit 20) v), '[]'),
      'notes', coalesce((select jsonb_agg(jsonb_build_object('token', x.token, 'at', x.at, 'text', x.body, 'photo', x.photo is not null, 'voice', x.voice is not null) order by x.at desc) from (select * from ridesafe.notes where rider_id = r.id and at > now() - interval '7 days' order by at desc limit 20) x), '[]')),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'kind', o.kind, 'address', o.address, 'items', o.items, 'total', o.total, 'status', o.status, 'payRef', o.pay_ref, 'tracking', o.tracking,
      'at', (o.created_at at time zone 'Asia/Kolkata')::date) order by o.created_at desc) from ridesafe.orders o where o.rider_id = r.id), '[]'::jsonb)) $$;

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
    'whatsapp', coalesce(p_data->>'whatsapp', ''), 'email', left(trim(coalesce(p_data->>'email','')), 80), 'promo', left(trim(coalesce(p_data->>'promo','')), 120), 'prices', pr, 'trial', coalesce(p_data->'trial' <> 'false', true), 'reveal', coalesce(p_data->'reveal' <> 'false', true), 'keepDays', case when p_data->>'keepDays' in ('30','90','180') then (p_data->>'keepDays')::int else 90 end);
  if d->'open' = 'true' and (d->>'upi' = '' or d->>'payee' = '' or d->>'whatsapp' = '' or d->>'business' = '') then raise exception 'need_details'; end if;
  update ridesafe.settings set data = data || d, updated_at = now() where id = true returning data into d; perform ridesafe.note('Changed shop settings'); return d;
end $$;

create or replace function public.send_note(p_code text, p_text text, p_photo text, p_voice text) returns text language plpgsql volatile security definer set search_path = '' as $$
declare r ridesafe.riders; k text := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
begin
  perform ridesafe.tidy();
  select * into r from ridesafe.riders where code = upper(p_code); if not found or r.data->'stopped' = 'true' then raise exception 'not_found'; end if;
  if p_photo is null and p_voice is null or length(coalesce(p_text, '')) > 300 or length(p_photo) > 700000 or length(p_voice) > 1500000 then raise exception 'bad_details'; end if;
  if p_photo is not null and p_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' or p_voice is not null and p_voice !~ '^data:audio/(mp4|webm|ogg|aac|mpeg);base64,[A-Za-z0-9+/=]+$' then raise exception 'bad_details'; end if;
  if ridesafe.barred(null, r.id) then raise exception 'too_busy'; end if;
  if ridesafe.over('note:' || ridesafe.caller(), 12, 60) or (select count(*) from ridesafe.notes where rider_id = r.id and at > now() - interval '1 day') >= 30
     or (select coalesce(sum(coalesce(length(photo), 0) + coalesce(length(voice), 0)), 0) from ridesafe.notes) > 200000000 then raise exception 'too_busy'; end if;
  insert into ridesafe.notes (token, rider_id, body, photo, voice) values (k, r.id, trim(coalesce(p_text, '')), p_photo, p_voice); return k;
end $$;

-- Opening a page after a scan. Family numbers are never in here until this browser has sent a contact request.
create function public.open_page(p_code text, p_sid text, p_key text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r ridesafe.riders; s jsonb; asked ridesafe.requests; n int;
begin
  select * into r from ridesafe.riders where code = upper(p_code); if not found then return null; end if;
  if not ridesafe.sid_ok(p_sid) then raise exception 'bad_details'; end if;
  if ridesafe.barred(p_sid, r.id) then return '{"error":"blocked"}'; end if;
  s := public.scan(p_code);
  if (ridesafe.owner(p_key)).id is distinct from r.id then
    if ridesafe.over('open:' || ridesafe.caller(), 80, 10) then return '{"error":"busy"}'; end if;
    if not exists (select 1 from ridesafe.visits v where v.sid = p_sid and v.rider_id = r.id and v.at > now() - interval '1 minute') then
      insert into ridesafe.visits (rider_id, sid, ip, device) values (r.id, p_sid, ridesafe.ip(), ridesafe.device()); perform public.count_scan(r.code);
      select count(*) into n from ridesafe.visits v where v.sid = p_sid and v.rider_id = r.id and v.at > now() - interval '1 day'; if n >= 6 then perform ridesafe.flag('Repeat scans', r.id, p_sid, 'Opened this page ' || n || ' times in a day'); end if;
      select count(distinct v.rider_id) into n from ridesafe.visits v where v.sid = p_sid and v.at > now() - interval '1 hour';
      if n >= 5 then perform ridesafe.flag('Many vehicles', null, p_sid, 'Opened ' || n || ' different vehicles in an hour'); end if;
      if n >= 12 then insert into ridesafe.blocks (key, until, why) values ('s:' || p_sid, now() + interval '1 hour', 'Automatic: too many vehicles'); end if;
    end if;
  end if;
  select * into asked from ridesafe.requests q where q.rider_id = r.id and q.sid = p_sid and q.status <> 'Withdrawn' and q.at > now() - interval '6 hours' order by q.at desc limit 1;
  if asked.id is null or (select data->'reveal' = 'false' from ridesafe.settings where id) then s := s || jsonb_build_object('contacts', coalesce((select jsonb_agg((c - 'mobile') || jsonb_build_object('name', split_part(trim(c->>'name'), ' ', 1)) order by o) from jsonb_array_elements(s->'contacts') with ordinality t(c, o)), '[]')); end if;
  return s || jsonb_build_object('asked', asked.token);
end $$;
drop function public.find_plate(text);
create function public.find_plate(p_plate text, p_sid text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare q text := ridesafe.norm_plate(p_plate);
begin
  if length(q) not between 5 and 12 then return '[]'; end if;
  if ridesafe.barred(p_sid, null) then return '{"error":"blocked"}'; end if;
  if ridesafe.over('find:' || ridesafe.caller(), 30, 10) then perform ridesafe.flag('Too many searches', null, p_sid, 'More than 30 vehicle numbers in 10 minutes'); return '{"error":"busy"}'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('code', x.code, 'first', split_part(trim(x.data->>'name'), ' ', 1), 'vehicle', concat_ws(' ', x.data->>'brand', x.data->>'model')) order by x.created_at)
    from (select * from ridesafe.riders r where ridesafe.norm_plate(r.data->>'plate') = q and (r.data->'privacy'->'plate') is distinct from 'false'::jsonb order by r.created_at limit 5) x), '[]');
end $$;

-- CAPTCHA: the browser must solve a small puzzle that costs a robot time. Each one works once.
create function public.new_check() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare c ridesafe.challenges; begin if ridesafe.over('check:' || ridesafe.caller(), 60, 10) then return '{"error":"busy"}'; end if;
  insert into ridesafe.challenges (salt, n) values (replace(gen_random_uuid()::text, '-', ''), floor(random() * 50000)::int) returning * into c;
  return jsonb_build_object('id', c.id, 'salt', c.salt, 'hash', encode(sha256(convert_to(c.salt || c.n, 'UTF8')), 'hex'), 'max', 50000); end $$;

create function public.ask_contact(p_code text, p_sid text, p_data jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r ridesafe.riders; q ridesafe.requests; n int; m text := p_data->>'mobile'; nm text := trim(coalesce(p_data->>'name', '')); loc boolean := coalesce(p_data->'okLocation' = 'true', false) and p_data->>'lat' ~ '^-?[0-9]{1,2}(\.[0-9]{1,8})?$' and p_data->>'lng' ~ '^-?[0-9]{1,3}(\.[0-9]{1,8})?$'; tk text := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_'); show boolean;
begin
  select * into r from ridesafe.riders where code = upper(p_code); if not found then raise exception 'not_found'; end if;
  if not ridesafe.sid_ok(p_sid) then raise exception 'bad_details'; end if;
  if ridesafe.barred(p_sid, r.id) then return '{"error":"blocked"}'; end if;
  if r.data->'stopped' = 'true' or (r.data->'privacy'->'family') is distinct from 'true'::jsonb then return '{"error":"off"}'; end if;
  if p_data->'ok' is distinct from 'true'::jsonb then return '{"error":"consent"}'; end if;
  if length(nm) not between 2 and 60 or coalesce(m, '') !~ '^[6-9][0-9]{9}$' or coalesce(p_data->>'reason', '') not in ('Accident','Medical emergency','Vehicle problem','Found the vehicle','Other') or length(coalesce(p_data->>'message', '')) > 300 or coalesce(p_data->>'website', '') <> '' then return '{"error":"details"}'; end if;
  delete from ridesafe.challenges c where c.id::text = p_data->>'check' and c.n::text = p_data->>'answer' and c.at > now() - interval '20 minutes';
  if not found then if ridesafe.over('bad:' || ridesafe.caller(), 5, 60) then perform ridesafe.flag('Failed CAPTCHA', r.id, p_sid, 'More than 5 wrong checks in an hour'); end if; return '{"error":"check"}'; end if;
  if ridesafe.over('ask:s:' || p_sid, 4, 60) or ridesafe.over('ask:i:' || ridesafe.caller(), 15, 60) or (select count(*) from ridesafe.requests where rider_id = r.id and at > now() - interval '1 day') >= 30 then perform ridesafe.flag('Too many requests', r.id, p_sid, 'Request limit reached'); return '{"error":"busy"}'; end if;
  insert into ridesafe.requests (token, rider_id, qr, name, mobile, reason, message, lat, lng, acc, consent, sid, ip, device) values (tk, r.id, r.code, nm, m, p_data->>'reason', trim(coalesce(p_data->>'message', '')),
    case when loc then (p_data->>'lat')::numeric end, case when loc then (p_data->>'lng')::numeric end, case when loc and p_data->>'acc' ~ '^[0-9]{1,6}$' then (p_data->>'acc')::int end,
    jsonb_build_object('version', '2027-01', 'contact', true, 'location', loc, 'at', now()), p_sid, ridesafe.ip(), ridesafe.device()) returning * into q;
  select count(*) into n from ridesafe.requests where sid = p_sid and at > now() - interval '1 hour'; if n >= 3 then perform ridesafe.flag('Repeat requests', r.id, p_sid, n || ' contact requests in an hour'); end if;
  select count(distinct rider_id) into n from ridesafe.requests where mobile = m and at > now() - interval '1 day'; if n >= 3 then perform ridesafe.flag('Same number, many vehicles', null, p_sid, 'One mobile number asked about ' || n || ' vehicles in a day'); end if;
  show := (select (data->'reveal') is distinct from 'false'::jsonb from ridesafe.settings where id);
  return jsonb_build_object('token', tk, 'phones', (select count(*) from ridesafe.pushes where rider_id = r.id), 'contacts', case when show then public.scan(r.code)->'contacts' else '[]' end);
end $$;
-- What happened to a request, and the helper's right to remove their details.
create function public.ask_status(p_token text) returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('told', told, 'status', status) from ridesafe.requests where token = p_token $$;
create function public.ask_withdraw(p_token text) returns boolean language plpgsql volatile security definer set search_path = '' as $$ begin
  update ridesafe.requests set name = 'Removed', mobile = '', message = '', lat = null, lng = null, acc = null, ip = null, device = null, sid = '', status = 'Withdrawn', consent = consent || jsonb_build_object('withdrawn', now()) where token = p_token and status <> 'Withdrawn'; return found; end $$;

create function ridesafe.asks(rid uuid) returns jsonb language sql stable set search_path = '' as $$ select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'mobile', q.mobile, 'reason', q.reason, 'message', q.message, 'lat', q.lat, 'lng', q.lng, 'acc', q.acc, 'device', q.device, 'status', q.status, 'told', q.told, 'at', q.at) order by q.at desc), '[]') from (select * from ridesafe.requests where rider_id = rid order by at desc limit 100) q $$;
create function public.my_requests(p_key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); begin if r.id is null then raise exception 'not_found'; end if;
  return jsonb_build_object('requests', ridesafe.asks(r.id), 'phones', (select count(*) from ridesafe.pushes where rider_id = r.id and family is null), 'family', coalesce((select jsonb_agg(f.mobile) from ridesafe.family f where f.rider_id = r.id and exists (select 1 from ridesafe.pushes p where p.family = f.token)), '[]')); end $$;
create function public.my_request(p_key text, p_id uuid, p_do text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); q ridesafe.requests; begin if r.id is null then raise exception 'not_found'; end if;
  select * into q from ridesafe.requests where id = p_id and rider_id = r.id; if not found then raise exception 'not_found'; end if;
  if p_do in ('Seen','Done') and q.status <> 'Withdrawn' then update ridesafe.requests set status = p_do where id = q.id;
  elsif p_do = 'delete' then delete from ridesafe.requests where id = q.id;
  elsif p_do = 'block' and q.sid <> '' then insert into ridesafe.blocks (key, rider_id, until, why) values ('s:' || q.sid, r.id, now() + interval '30 days', 'Blocked by the owner'); perform ridesafe.flag('Reported by owner', r.id, q.sid, 'The owner blocked this person'); update ridesafe.requests set status = 'Done' where id = q.id; end if;
  return public.my_requests(p_key); end $$;

-- Alerts on phones. Each family contact gets a private link from the owner.
create function ridesafe.add_push(rid uuid, fam text, s jsonb) returns boolean language plpgsql volatile set search_path = '' as $$ begin
  if coalesce(s->>'endpoint', '') !~ '^https://([a-z0-9.-]+\.)?(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/' or length(s->>'endpoint') > 1000 or coalesce(s->'keys'->>'p256dh', '') !~ '^[A-Za-z0-9_=+/-]{60,120}$' or coalesce(s->'keys'->>'auth', '') !~ '^[A-Za-z0-9_=+/-]{16,40}$' then raise exception 'bad_details'; end if;
  if (select count(*) from ridesafe.pushes where rider_id = rid) >= 20 then raise exception 'too_busy'; end if;
  insert into ridesafe.pushes (endpoint, p256dh, auth, rider_id, family) values (s->>'endpoint', s->'keys'->>'p256dh', s->'keys'->>'auth', rid, fam) on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, rider_id = excluded.rider_id, family = excluded.family, at = now(); return true; end $$;
create function public.save_push(p_key text, p_sub jsonb) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); begin if r.id is null then raise exception 'not_found'; end if; return ridesafe.add_push(r.id, null, p_sub); end $$;
create function public.drop_push(p_endpoint text) returns boolean language plpgsql volatile security definer set search_path = '' as $$ begin delete from ridesafe.pushes where endpoint = p_endpoint; return found; end $$;
create function public.family_link(p_key text, p_mobile text) returns text language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); t text; begin
  if r.id is null or not exists (select 1 from jsonb_array_elements(r.data->'contacts') c where c->>'mobile' = p_mobile) then raise exception 'not_found'; end if;
  insert into ridesafe.family (token, rider_id, mobile) values (translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_'), r.id, p_mobile) on conflict (rider_id, mobile) do nothing; select token into t from ridesafe.family where rider_id = r.id and mobile = p_mobile; return t; end $$;
create function ridesafe.kin(t text) returns ridesafe.riders language sql stable set search_path = '' as $$ select r from ridesafe.family f join ridesafe.riders r on r.id = f.rider_id where f.token = t and exists (select 1 from jsonb_array_elements(r.data->'contacts') c where c->>'mobile' = f.mobile) $$;
create function public.family_page(p_token text) returns jsonb language plpgsql stable security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.kin(p_token); begin if r.id is null then return null; end if;
  return jsonb_build_object('first', split_part(trim(r.data->>'name'), ' ', 1), 'plate', r.data->>'plate', 'requests', (select coalesce(jsonb_agg(x - 'device'), '[]') from jsonb_array_elements(ridesafe.asks(r.id)) x where (x->>'at')::timestamptz > now() - interval '7 days' and x->>'status' <> 'Withdrawn')); end $$;
create function public.family_push(p_token text, p_sub jsonb) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.kin(p_token); begin if r.id is null then raise exception 'not_found'; end if; return ridesafe.add_push(r.id, p_token, p_sub); end $$;
-- Only our own server knows the secret, so nobody else can read where alerts go.
create function ridesafe.server(p text) returns boolean language sql stable set search_path = '' as $$ select exists (select 1 from ridesafe.server_keys where hash = encode(sha256(convert_to(coalesce(p, ''), 'UTF8')), 'hex')) $$;
create function public.push_take(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare o jsonb; begin if not ridesafe.server(p_secret) then raise exception 'not_found'; end if;
  with q as (update ridesafe.requests set sent_at = now() where id in (select id from ridesafe.requests where sent_at is null and status = 'New' and at > now() - interval '1 hour' order by at limit 20 for update skip locked) returning *)
  select jsonb_agg(jsonb_build_object('id', q.id, 'endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth, 'title', case when q.reason in ('Accident','Medical emergency') then 'URGENT: ' else '' end || q.reason || ', ' || (r.data->>'plate'), 'body', split_part(q.name, ' ', 1) || ' scanned the RideSafe sticker and wants to reach you. Tap to see and call.', 'url', case when p.family is null then '/owner/requests' else '/family/' || p.family end)) into o
    from q join ridesafe.riders r on r.id = q.rider_id join ridesafe.pushes p on p.rider_id = q.rider_id and (p.family is null or (ridesafe.kin(p.family)).id is not null); return coalesce(o, '[]'); end $$;
create function public.push_done(p_secret text, p_sent jsonb, p_gone jsonb) returns boolean language plpgsql volatile security definer set search_path = '' as $$ begin if not ridesafe.server(p_secret) then raise exception 'not_found'; end if;
  update ridesafe.requests q set told = x.v::int from jsonb_each_text(p_sent) x(k, v) where q.id::text = x.k; delete from ridesafe.pushes where endpoint in (select jsonb_array_elements_text(p_gone)); return true; end $$;

create function public.admin_safety() returns jsonb language plpgsql stable security definer set search_path = '' as $$ begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if; return jsonb_build_object(
  'requests', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'owner', r.data->>'name', 'plate', r.data->>'plate', 'qr', q.qr, 'name', q.name, 'mobile', q.mobile, 'reason', q.reason, 'message', q.message, 'lat', q.lat, 'lng', q.lng, 'acc', q.acc, 'consent', q.consent, 'sid', q.sid, 'ip', q.ip, 'device', q.device, 'status', q.status, 'told', q.told, 'at', q.at) order by q.at desc) from (select * from ridesafe.requests order by at desc limit 500) q join ridesafe.riders r on r.id = q.rider_id), '[]'),
  'visits', coalesce((select jsonb_agg(jsonb_build_object('plate', r.data->>'plate', 'qr', r.code, 'sid', v.sid, 'ip', v.ip, 'device', v.device, 'at', v.at) order by v.at desc) from (select * from ridesafe.visits order by at desc limit 200) v join ridesafe.riders r on r.id = v.rider_id), '[]'),
  'alerts', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'plate', r.data->>'plate', 'sid', a.sid, 'ip', a.ip, 'detail', a.detail, 'open', a.open, 'at', a.at) order by a.open desc, a.at desc) from (select * from ridesafe.alerts order by open desc, at desc limit 200) a left join ridesafe.riders r on r.id = a.rider_id), '[]'),
  'blocks', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'key', b.key, 'plate', r.data->>'plate', 'until', b.until, 'why', b.why) order by b.at desc) from ridesafe.blocks b left join ridesafe.riders r on r.id = b.rider_id where b.until > now()), '[]')); end $$;
create function public.admin_guard(p_do text, p_id text, p_days int) returns boolean language plpgsql volatile security definer set search_path = '' as $$ begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  if p_do = 'block' and p_id ~ '^(s:[A-Za-z0-9_-]{22}|i:[0-9A-Fa-f.:]{3,60})$' and p_days between 1 and 90 then insert into ridesafe.blocks (key, until, why) values (p_id, now() + make_interval(days => p_days), 'Blocked by admin');
  elsif p_do = 'unblock' then delete from ridesafe.blocks where id::text = p_id; elsif p_do = 'close' then update ridesafe.alerts set open = false where id::text = p_id; elsif p_do = 'done' then update ridesafe.requests set status = 'Done' where id::text = p_id and status <> 'Withdrawn'; elsif p_do = 'delete' then delete from ridesafe.requests where id::text = p_id; else raise exception 'bad_details'; end if;
  perform ridesafe.note('Safety: ' || p_do || case when p_do = 'block' then ' for ' || p_days || ' days' else '' end); return true; end $$;

-- If the first try to send alerts is missed, the database asks the website again every minute.
create function ridesafe.kick() returns void language plpgsql volatile set search_path = '' as $$ begin if exists (select 1 from ridesafe.requests where sent_at is null and status = 'New' and at between now() - interval '1 hour' and now() - interval '15 seconds') then execute 'select net.http_post(url := (select url from ridesafe.server_keys where id) || ''/api/notify'', body := ''{}''::jsonb)'; end if; end $$;
revoke execute on all functions in schema ridesafe from public, anon, authenticated;
revoke execute on function public.scan(text), public.count_scan(text) from public, anon, authenticated;
do $x$ declare f text; begin
  foreach f in array array['open_page(text,text,text)','find_plate(text,text)','new_check()','ask_contact(text,text,jsonb)','ask_status(text)','ask_withdraw(text)','my_requests(text)','my_request(text,uuid,text)','save_push(text,jsonb)','drop_push(text)','family_link(text,text)','family_page(text)','family_push(text,jsonb)','push_take(text)','push_done(text,jsonb,jsonb)'] loop execute 'revoke execute on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated'; end loop;
  foreach f in array array['admin_safety()','admin_guard(text,text,int)'] loop execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated'; end loop;
  if exists (select 1 from pg_available_extensions where name = 'pg_net') and exists (select 1 from pg_extension where extname = 'pg_cron') then execute 'create extension if not exists pg_net'; perform cron.schedule('ridesafe-alerts', '* * * * *', 'select ridesafe.kick()'); end if; end $x$;
