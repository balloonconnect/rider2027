-- Offers, income and expenses, order alerts for the admin, and contact requests kept as a record.
create table ridesafe.offers (id uuid primary key default gen_random_uuid(), title text not null, code text not null default '', kind text not null check (kind in ('percent','rupees')), value int not null check (value > 0), applies text[] not null, starts date not null, ends date, most int, on_sale boolean not null default true, at timestamptz not null default now());
create unique index offers_code on ridesafe.offers (code) where code <> '';
create table ridesafe.ledger (id uuid primary key default gen_random_uuid(), kind text not null check (kind in ('income','expense')), amount int not null check (amount > 0), category text not null, note text not null default '', on_date date not null, order_id text unique, at timestamptz not null default now());
create index ledger_date on ridesafe.ledger (on_date desc);
create table ridesafe.admin_pushes (endpoint text primary key, p256dh text not null, auth text not null, email text not null, at timestamptz not null default now());
create table ridesafe.admin_news (key text primary key, title text not null, body text not null, at timestamptz not null default now(), sent_at timestamptz);
-- An incident report keeps its own copy of the records for one year, so a police complaint does not lose them when requests are deleted.
create table ridesafe.reports (no text primary key, rider_id uuid not null references ridesafe.riders(id) on delete cascade, note text not null, records jsonb not null, hash text not null, at timestamptz not null default now());
create index reports_rider on ridesafe.reports (rider_id, at desc);
create function ridesafe.reports_of(r ridesafe.riders) returns jsonb language sql stable set search_path = '' as $$ select coalesce(jsonb_agg(jsonb_build_object('no', x.no, 'note', x.note, 'records', x.records, 'hash', x.hash, 'at', x.at, 'owner', r.data->>'name', 'mobile', r.data->>'mobile', 'plate', r.data->>'plate', 'vehicle', trim(concat_ws(' ', r.data->>'brand', r.data->>'model')), 'qr', r.code) order by x.at desc), '[]') from ridesafe.reports x where x.rider_id = r.id $$;
do $x$ declare t text; begin foreach t in array array['reports','offers','ledger','admin_pushes','admin_news'] loop execute format('alter table ridesafe.%I enable row level security', t); execute format('revoke all on ridesafe.%I from public, anon, authenticated', t); end loop; end $x$;
alter table ridesafe.orders add column ref_at timestamptz, add column discount int not null default 0, add column offer text not null default '', add column offer_id uuid references ridesafe.offers(id) on delete set null;
update ridesafe.orders set ref_at = created_at where pay_ref <> '';
-- New accounts start when the payment is confirmed. Call 112, family and medical details work from the first minute.
update ridesafe.settings set data = data || '{"trial":false}'::jsonb where id = true;

-- Small changes to functions that exist. It stops if the text to change is not found.
do $x$ declare p text[]; d text; begin
  foreach p slice 1 in array array[
    ['ridesafe.mine(ridesafe.riders)', $a$'tracking', o.tracking,$a$, $a$'tracking', o.tracking, 'refAt', o.ref_at, 'discount', o.discount, 'offer', o.offer,$a$],
    ['public.admin_data()', $a$'tracking', o.tracking,$a$, $a$'tracking', o.tracking, 'refAt', o.ref_at, 'discount', o.discount, 'offer', o.offer,$a$],
    ['ridesafe.asks(uuid)', $a$'device', q.device,$a$, $a$'device', q.device, 'ip', q.ip, 'session', left(q.sid, 8), 'consent', q.consent, 'same', (select count(*) from ridesafe.requests z where z.rider_id = q.rider_id and z.sid = q.sid and q.sid <> ''), 'opens', (select count(*) from ridesafe.visits v where v.rider_id = q.rider_id and v.sid = q.sid and q.sid <> ''),$a$],
    ['public.family_page(text)', $a$x - 'device'$a$, $a$x - array['device','ip','session','same','opens','consent']$a$],
    ['public.ask_withdraw(text)', $a$ ip = null, device = null, sid = '',$a$, ''],
    ['ridesafe.tidy()', $a$update ridesafe.requests set ip = null, sid = '' where at < now() - interval '30 days' and ip is not null$a$, $a$delete from ridesafe.admin_news where at < now() - interval '30 days'; delete from ridesafe.reports where at < now() - interval '1 year'$a$],
    ['public.my_requests(text)', $a$jsonb_build_object('requests', ridesafe.asks(r.id),$a$, $a$jsonb_build_object('reports', ridesafe.reports_of(r), 'requests', ridesafe.asks(r.id),$a$],
    ['public.admin_safety()', $a$return jsonb_build_object($a$, $a$return jsonb_build_object('reports', coalesce((select jsonb_agg(x order by x->>'at' desc) from ridesafe.riders o, lateral jsonb_array_elements(ridesafe.reports_of(o)) x where exists (select 1 from ridesafe.reports y where y.rider_id = o.id)), '[]'),$a$]
  ] loop d := pg_get_functiondef(p[1]::regprocedure); if position(p[2] in d) = 0 then raise exception 'not found in %', p[1]; end if; execute replace(d, p[2], p[3]); end loop; end $x$;

-- The best offer for this order. A code is used only when the customer typed it.
create function ridesafe.offer_for(p_kind text, p_total int, p_code text) returns ridesafe.offers language sql stable set search_path = '' as $$
  select o from ridesafe.offers o where o.on_sale and p_kind = any(o.applies) and ridesafe.today() >= o.starts and (o.ends is null or ridesafe.today() <= o.ends) and (o.code = '' or o.code = upper(trim(coalesce(p_code, ''))))
    and (o.most is null or (select count(*) from ridesafe.orders x where x.offer_id = o.id and x.status <> 'Cancelled' and (x.pay_ref <> '' or x.paid_at is not null)) < o.most)
  order by case o.kind when 'percent' then p_total * o.value / 100 else o.value end desc, o.at limit 1 $$;
create function ridesafe.cut(o ridesafe.offers, t int) returns int language sql immutable set search_path = '' as $$ select greatest(0, least(t - 1, case o.kind when 'percent' then t * o.value / 100 else o.value end)) $$;
create or replace function public.shop() returns jsonb language sql stable security definer set search_path = '' as $$
  select data || jsonb_build_object('offers', coalesce((select jsonb_agg(jsonb_build_object('title', o.title, 'kind', o.kind, 'value', o.value, 'applies', o.applies, 'ends', o.ends) order by o.at) from ridesafe.offers o where o.on_sale and o.code = '' and ridesafe.today() >= o.starts and (o.ends is null or ridesafe.today() <= o.ends)
    and (o.most is null or (select count(*) from ridesafe.orders x where x.offer_id = o.id and x.status <> 'Cancelled' and (x.pay_ref <> '' or x.paid_at is not null)) < o.most)), '[]')) from ridesafe.settings where id $$;
create function public.check_offer(p_code text, p_kind text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare o ridesafe.offers; begin
  if ridesafe.over('code:' || ridesafe.caller(), 20, 10) then return '{"error":"busy"}'; end if;
  select * into o from ridesafe.offers x where x.code <> '' and x.code = upper(trim(p_code)) and x.on_sale and p_kind = any(x.applies) and ridesafe.today() >= x.starts and (x.ends is null or ridesafe.today() <= x.ends)
    and (x.most is null or (select count(*) from ridesafe.orders y where y.offer_id = x.id and y.status <> 'Cancelled' and (y.pay_ref <> '' or y.paid_at is not null)) < x.most);
  if o.id is null then return '{"error":"none"}'; end if; return jsonb_build_object('title', o.title, 'kind', o.kind, 'value', o.value, 'applies', o.applies, 'ends', o.ends); end $$;

create function ridesafe.news(k text, t text, b text) returns void language sql volatile set search_path = '' as $$ insert into ridesafe.admin_news (key, title, body) values (k, t, b) on conflict (key) do nothing $$;
drop function public.place_order(text, text, jsonb, text); drop function ridesafe.make_order(ridesafe.riders, text, jsonb, text);
create function ridesafe.make_order(r ridesafe.riders, p_kind text, p_qty jsonb, p_address text, p_code text default '') returns text language plpgsql volatile set search_path = '' as $$
declare s jsonb; q jsonb := '{}'; k text; n int; t int := 0; names text[] := '{}'; a text := trim(coalesce(p_address, '')); i text; o ridesafe.offers; c int := 0;
begin
  select data into s from ridesafe.settings;
  if p_kind not in ('plan','renew','stickers') or p_kind is null then raise exception 'bad_details'; end if;
  if p_kind <> 'renew' and length(a) not between 8 and 300 then raise exception 'bad_address'; end if;
  if p_kind = 'plan' and r.plan_ends is not null or p_kind = 'renew' and r.plan_ends is null then raise exception 'bad_details'; end if;
  if p_kind <> 'stickers' then
    select x.id into i from ridesafe.orders x where x.rider_id = r.id and x.kind = p_kind and x.status = 'To pay' and x.pay_ref <> '' limit 1; if i is not null then return i; end if;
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
  o := ridesafe.offer_for(p_kind, t, p_code); if o.id is not null then c := ridesafe.cut(o, t); end if;
  insert into ridesafe.orders (id, rider_id, kind, qty, items, total, address, discount, offer, offer_id) values ('RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)), r.id, p_kind, q, array_to_string(names, ', '), t - c, a, c, case when c > 0 then o.title else '' end, case when c > 0 then o.id end) returning id into i; return i;
end $$;
create function public.place_order(p_key text, p_kind text, p_qty jsonb, p_address text, p_code text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key); i text;
begin
  if r.id is null then raise exception 'not_found'; end if;
  if (select data->'open' from ridesafe.settings) is distinct from 'true'::jsonb then raise exception 'closed'; end if;
  if (select count(*) from ridesafe.orders where rider_id = r.id and created_at > now() - interval '1 day') >= 10 then raise exception 'too_busy'; end if;
  i := ridesafe.make_order(r, p_kind, p_qty, p_address, left(p_code, 20));
  perform ridesafe.news('new:' || i, 'New order, ₹' || o.total, o.items || '. Order ' || o.id || '. Not paid yet.') from ridesafe.orders o where o.id = i and o.pay_ref = ''; return ridesafe.mine(r);
end $$;
create or replace function public.pay_ref(p_key text, p_id text, p_ref text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders := ridesafe.owner(p_key); x text := upper(regexp_replace(coalesce(p_ref, ''), '\s', '', 'g'));
begin
  if r.id is null then raise exception 'not_found'; end if; if x !~ '^[A-Z0-9]{8,35}$' then raise exception 'bad_ref'; end if;
  update ridesafe.orders set pay_ref = x, ref_at = coalesce(ref_at, now()) where id = p_id and rider_id = r.id and status = 'To pay'; if not found then raise exception 'not_found'; end if;
  perform ridesafe.news('paid:' || o.id, 'Payment to check, ₹' || o.total, o.items || '. Confirm it within 12 hours. Order ' || o.id || '.') from ridesafe.orders o where o.id = p_id; return ridesafe.mine(r);
end $$;

-- A confirmed payment is income. Undoing it removes the income. Deleting the order or the owner keeps the money in the books.
create function ridesafe.book() returns trigger language plpgsql set search_path = '' as $$ begin
  if new.paid_at is null or new.total < 1 then delete from ridesafe.ledger where order_id = new.id;
  else insert into ridesafe.ledger (kind, amount, category, note, on_date, order_id) values ('income', new.total, 'Website order', new.items, (new.paid_at at time zone 'Asia/Kolkata')::date, new.id) on conflict (order_id) do update set amount = excluded.amount, on_date = excluded.on_date; end if; return new; end $$;
create trigger book after insert or update of paid_at, total on ridesafe.orders for each row execute function ridesafe.book();
insert into ridesafe.ledger (kind, amount, category, note, on_date, order_id) select 'income', total, 'Website order', items, (paid_at at time zone 'Asia/Kolkata')::date, id from ridesafe.orders where paid_at is not null and total > 0;

create function public.admin_business() returns jsonb language plpgsql stable security definer set search_path = '' as $$ begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if; return jsonb_build_object(
  'phones', (select count(*) from ridesafe.admin_pushes),
  'offers', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'title', o.title, 'code', o.code, 'kind', o.kind, 'value', o.value, 'applies', o.applies, 'starts', o.starts, 'ends', o.ends, 'most', o.most, 'on', o.on_sale, 'used', (select count(*) from ridesafe.orders x where x.offer_id = o.id and x.paid_at is not null)) order by o.at desc) from ridesafe.offers o), '[]'),
  'ledger', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'kind', l.kind, 'amount', l.amount, 'category', l.category, 'note', l.note, 'date', l.on_date, 'order', l.order_id, 'gone', l.order_id is not null and not exists (select 1 from ridesafe.orders x where x.id = l.order_id)) order by l.on_date desc, l.at desc) from (select * from ridesafe.ledger order by on_date desc, at desc limit 10000) l), '[]')); end $$;
create function public.admin_offer(p_id uuid, p_data jsonb) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare c text := upper(trim(coalesce(p_data->>'code', ''))); t text := left(trim(coalesce(p_data->>'title', '')), 60); a text[]; s date := nullif(p_data->>'starts', '')::date; e date := nullif(p_data->>'ends', '')::date; v int; m int; begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  if p_data->>'value' !~ '^[0-9]{1,5}$' or p_data->>'value' is null or coalesce(p_data->>'most', '') !~ '^[0-9]{0,5}$' then raise exception 'bad_offer'; end if; v := (p_data->>'value')::int; m := nullif(nullif(p_data->>'most', '')::int, 0);
  select array_agg(x) into a from jsonb_array_elements_text(p_data->'applies') x where x in ('plan','renew','stickers');
  if t = '' or c !~ '^([A-Z0-9]{3,20})?$' or p_data->>'kind' not in ('percent','rupees') or p_data->>'kind' is null or v < 1 or p_data->>'kind' = 'percent' and v > 90 or a is null or s is null or e < s then raise exception 'bad_offer'; end if;
  begin if p_id is null then insert into ridesafe.offers (title, code, kind, value, applies, starts, ends, most, on_sale) values (t, c, p_data->>'kind', v, a, s, e, m, coalesce(p_data->'on' <> 'false', true));
    else update ridesafe.offers set title = t, code = c, kind = p_data->>'kind', value = v, applies = a, starts = s, ends = e, most = m, on_sale = coalesce(p_data->'on' <> 'false', true) where id = p_id; if not found then raise exception 'not_found'; end if; end if;
  exception when unique_violation then raise exception 'code_used'; end; perform ridesafe.note('Saved offer ' || t); return true; end $$;
create function public.admin_offer_delete(p_id uuid) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare t text; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if; delete from ridesafe.offers where id = p_id returning title into t; if t is null then return false; end if; perform ridesafe.note('Deleted offer ' || t); return true; end $$;
create function public.admin_entry(p_id uuid, p_data jsonb) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare k text := p_data->>'kind'; c text := left(trim(coalesce(p_data->>'category', '')), 40); n text := left(trim(coalesce(p_data->>'note', '')), 200); d date := nullif(p_data->>'date', '')::date; v int; begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  if p_data->>'amount' !~ '^[1-9][0-9]{0,7}$' or p_data->>'amount' is null or k not in ('income','expense') or k is null or c = '' or d is null or d > ridesafe.today() + 1 or d < '2020-01-01' then raise exception 'bad_entry'; end if; v := (p_data->>'amount')::int;
  if p_id is null then insert into ridesafe.ledger (kind, amount, category, note, on_date) values (k, v, c, n, d);
  else update ridesafe.ledger set kind = k, amount = v, category = c, note = n, on_date = d where id = p_id and order_id is null; if not found then raise exception 'not_found'; end if; end if;
  perform ridesafe.note(case when p_id is null then 'Added ' else 'Changed ' end || k || ' ₹' || v || ', ' || c); return true; end $$;
-- Income from an order that still exists is changed in Orders, so the two always agree.
create function public.admin_entry_delete(p_id uuid) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare w text; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  delete from ridesafe.ledger l where l.id = p_id and (l.order_id is null or not exists (select 1 from ridesafe.orders x where x.id = l.order_id)) returning kind || ' ₹' || amount || ', ' || category into w; if w is null then return false; end if; perform ridesafe.note('Deleted ' || w); return true; end $$;
create function public.admin_push(p_sub jsonb) returns boolean language plpgsql volatile security definer set search_path = '' as $$ begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  if coalesce(p_sub->>'endpoint', '') !~ '^https://([a-z0-9.-]+\.)?(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/' or length(p_sub->>'endpoint') > 1000 or coalesce(p_sub->'keys'->>'p256dh', '') !~ '^[A-Za-z0-9_=+/-]{60,120}$' or coalesce(p_sub->'keys'->>'auth', '') !~ '^[A-Za-z0-9_=+/-]{16,40}$' then raise exception 'bad_details'; end if;
  insert into ridesafe.admin_pushes (endpoint, p256dh, auth, email) values (p_sub->>'endpoint', p_sub->'keys'->>'p256dh', p_sub->'keys'->>'auth', coalesce((select email from auth.users where id = auth.uid()), '')) on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, email = excluded.email, at = now(); return true; end $$;

create function public.my_report(p_key text, p_ids jsonb, p_note text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); c jsonb; n text := trim(coalesce(p_note, '')); i text; begin if r.id is null then raise exception 'not_found'; end if;
  select jsonb_agg(x order by x->>'at') into c from jsonb_array_elements(ridesafe.asks(r.id)) x where p_ids ? (x->>'id'); if c is null or length(n) not between 5 and 2000 then raise exception 'bad_details'; end if;
  if (select count(*) from ridesafe.reports where rider_id = r.id and at > now() - interval '1 day') >= 10 then raise exception 'too_busy'; end if;
  i := 'IR-' || to_char(ridesafe.today(), 'YYYYMMDD') || '-' || upper(encode(extensions.gen_random_bytes(3), 'hex')); insert into ridesafe.reports (no, rider_id, note, records, hash) values (i, r.id, n, c, encode(sha256(convert_to(c::text, 'UTF8')), 'hex')); return public.my_requests(p_key); end $$;

-- Requests are a record now: the owner can only mark them as seen.
create or replace function public.my_request(p_key text, p_id uuid, p_do text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); begin if r.id is null then raise exception 'not_found'; end if;
  if p_do = 'Seen' then update ridesafe.requests set status = 'Seen' where rider_id = r.id and status = 'New' and (p_id is null or id = p_id); end if; return public.my_requests(p_key); end $$;
create or replace function public.push_take(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare o jsonb; a jsonb; begin if not ridesafe.server(p_secret) then raise exception 'not_found'; end if;
  with q as (update ridesafe.requests set sent_at = now() where id in (select id from ridesafe.requests where sent_at is null and status <> 'Withdrawn' and at > now() - interval '1 hour' order by at limit 20 for update skip locked) returning *)
  select jsonb_agg(jsonb_build_object('id', q.id, 'endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth, 'title', case when q.reason in ('Accident','Medical emergency') then 'URGENT: ' else '' end || q.reason || ', ' || (r.data->>'plate'), 'body', split_part(q.name, ' ', 1) || ' scanned the RideSafe sticker and wants to reach you. Tap to see and call.', 'url', case when p.family is null then '/owner/requests' else '/family/' || p.family end)) into o
    from q join ridesafe.riders r on r.id = q.rider_id join ridesafe.pushes p on p.rider_id = q.rider_id and (p.family is null or (ridesafe.kin(p.family)).id is not null);
  with n as (update ridesafe.admin_news set sent_at = now() where key in (select key from ridesafe.admin_news where sent_at is null and at > now() - interval '12 hours' order by at limit 20 for update skip locked) returning *)
  select jsonb_agg(jsonb_build_object('id', n.key, 'endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth, 'title', n.title, 'body', n.body, 'url', '/admin/orders')) into a from n cross join ridesafe.admin_pushes p join ridesafe.admins m on lower(m.email) = lower(p.email);
  return coalesce(o, '[]') || coalesce(a, '[]'); end $$;
create or replace function public.push_done(p_secret text, p_sent jsonb, p_gone jsonb) returns boolean language plpgsql volatile security definer set search_path = '' as $$ begin if not ridesafe.server(p_secret) then raise exception 'not_found'; end if;
  update ridesafe.requests q set told = x.v::int from jsonb_each_text(p_sent) x(k, v) where q.id::text = x.k; delete from ridesafe.pushes where endpoint in (select jsonb_array_elements_text(p_gone)); delete from ridesafe.admin_pushes where endpoint in (select jsonb_array_elements_text(p_gone)); return true; end $$;
-- Every minute: reminds the admin two hours before the 12 hours are over, and sends any alert that was missed.
create or replace function ridesafe.kick() returns void language plpgsql volatile set search_path = '' as $$ begin
  perform ridesafe.news('late:' || o.id, '2 hours left: confirm ₹' || o.total, 'Order ' || o.id || ' was paid 10 hours ago. Check your UPI app and mark it Paid.') from ridesafe.orders o where o.status = 'To pay' and o.pay_ref <> '' and o.ref_at between now() - interval '24 hours' and now() - interval '10 hours';
  if exists (select 1 from ridesafe.requests where sent_at is null and status <> 'Withdrawn' and at between now() - interval '1 hour' and now() - interval '15 seconds') or exists (select 1 from ridesafe.admin_news where sent_at is null and at between now() - interval '12 hours' and now()) then execute 'select net.http_post(url := (select url from ridesafe.server_keys where id) || ''/api/notify'', body := ''{}''::jsonb)'; end if; end $$;

revoke execute on all functions in schema ridesafe from public, anon, authenticated;
do $x$ declare f text; begin
  foreach f in array array['place_order(text,text,jsonb,text,text)','check_offer(text,text)','my_report(text,jsonb,text)'] loop execute 'revoke execute on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated'; end loop;
  foreach f in array array['admin_business()','admin_offer(uuid,jsonb)','admin_offer_delete(uuid)','admin_entry(uuid,jsonb)','admin_entry_delete(uuid)','admin_push(jsonb)'] loop execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated'; end loop; end $x$;
