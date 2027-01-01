-- Sales managers: their own link and login, customers by name and mobile number, and commission.
create table ridesafe.sellers (id uuid primary key default gen_random_uuid(), code text not null unique, name text not null, mobile text not null unique, pin_hash text not null, kind text not null check (kind in ('percent','rupees')), value int not null check (value >= 0), every boolean not null default false, active boolean not null default true, at timestamptz not null default now());
create table ridesafe.seller_sessions (key_hash text primary key, seller_id uuid not null references ridesafe.sellers(id) on delete cascade, at timestamptz not null default now());
create table ridesafe.prospects (id uuid primary key default gen_random_uuid(), token text not null unique, seller_id uuid not null references ridesafe.sellers(id) on delete cascade, name text not null, mobile text not null unique, at timestamptz not null default now());
create index prospects_seller on ridesafe.prospects (seller_id, at desc);
create table ridesafe.commissions (order_id text primary key, seller_id uuid not null references ridesafe.sellers(id), kind text not null, value int not null, sale int not null, amount int not null, at timestamptz not null default now());
create index commissions_seller on ridesafe.commissions (seller_id, at desc);
create table ridesafe.payouts (id uuid primary key default gen_random_uuid(), seller_id uuid not null references ridesafe.sellers(id), ledger_id uuid not null unique references ridesafe.ledger(id) on delete cascade, amount int not null check (amount > 0), note text not null default '', on_date date not null, at timestamptz not null default now());
alter table ridesafe.riders add column seller_id uuid references ridesafe.sellers(id) on delete set null;
do $x$ declare t text; begin foreach t in array array['sellers','seller_sessions','prospects','commissions','payouts'] loop execute format('alter table ridesafe.%I enable row level security', t); execute format('revoke all on ridesafe.%I from public, anon, authenticated', t); end loop; end $x$;

create function ridesafe.share(k text, v int, t int) returns int language sql immutable set search_path = '' as $$ select case k when 'percent' then round(t * v / 100.0)::int else least(v, t) end $$;
-- Commission is kept at the rate of the day it was earned.
create function ridesafe.earn(o ridesafe.orders) returns void language plpgsql volatile set search_path = '' as $$ declare s ridesafe.sellers; begin
  if o.paid_at is null or o.total < 1 then delete from ridesafe.commissions where order_id = o.id; return; end if;
  update ridesafe.commissions c set sale = o.total, amount = ridesafe.share(c.kind, c.value, o.total) where c.order_id = o.id; if found then return; end if;
  select x.* into s from ridesafe.sellers x join ridesafe.riders r on r.seller_id = x.id where r.id = o.rider_id; if s.id is null or not (s.every or o.kind = 'plan') then return; end if;
  insert into ridesafe.commissions (order_id, seller_id, kind, value, sale, amount, at) values (o.id, s.id, s.kind, s.value, o.total, ridesafe.share(s.kind, s.value, o.total), o.paid_at); end $$;
create function ridesafe.earn_now() returns trigger language plpgsql set search_path = '' as $$ begin perform ridesafe.earn(new); return new; end $$;
create trigger earn after insert or update of paid_at, total on ridesafe.orders for each row execute function ridesafe.earn_now();

-- A customer belongs to the sales manager who added their mobile number first, or whose link they opened.
create function ridesafe.sold_by(m text, c text) returns uuid language sql stable set search_path = '' as $$ select coalesce((select s.id from ridesafe.prospects p join ridesafe.sellers s on s.id = p.seller_id where p.mobile = m and s.active and p.at > now() - interval '90 days'), (select s.id from ridesafe.sellers s where s.code = upper(c) and s.active)) $$;
drop function public.sign_up(text, text, jsonb, uuid);
create function public.sign_up(p_key text, p_pin text, p_data jsonb, p_lead uuid, p_ref text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare r ridesafe.riders; d jsonb := ridesafe.check_data(p_data); h text := ridesafe.pin(p_pin);
begin
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'bad_key'; end if;
  if (select count(*) from ridesafe.riders where created_at > now() - interval '1 hour') >= 200 then raise exception 'too_busy'; end if;
  begin insert into ridesafe.riders (code, data, joined, pin_hash, paused, seller_id) values (ridesafe.new_code(), d, ridesafe.today(), h, coalesce((select s.data->'trial' = 'false' from ridesafe.settings s where s.id), false), ridesafe.sold_by(d->>'mobile', left(p_ref, 10))) returning * into r; exception when unique_violation then raise exception 'mobile_used'; end;
  insert into ridesafe.sessions (key_hash, rider_id) values (ridesafe.hash(p_key), r.id);
  delete from ridesafe.leads where id = p_lead or data->>'mobile' = d->>'mobile'; return ridesafe.mine(r);
end $$;

-- The sales manager's own page. It never holds family, medical, vehicle paper or address details.
create function ridesafe.seller(k text) returns ridesafe.sellers language sql stable set search_path = '' as $$ select s from ridesafe.seller_sessions x join ridesafe.sellers s on s.id = x.seller_id where x.key_hash = ridesafe.hash(k) and s.active $$;
create function ridesafe.sales_of(s ridesafe.sellers) returns jsonb language sql stable set search_path = '' as $$ select jsonb_build_object('code', s.code, 'name', s.name, 'kind', s.kind, 'value', s.value, 'every', s.every,
  'earned', (select coalesce(sum(amount), 0) from ridesafe.commissions where seller_id = s.id), 'paid', (select coalesce(sum(amount), 0) from ridesafe.payouts where seller_id = s.id),
  'sales', coalesce((select jsonb_agg(jsonb_build_object('order', c.order_id, 'sale', c.sale, 'amount', c.amount, 'at', c.at, 'name', coalesce((select split_part(trim(r.data->>'name'), ' ', 1) from ridesafe.orders o join ridesafe.riders r on r.id = o.rider_id where o.id = c.order_id), 'Closed account')) order by c.at desc) from (select * from ridesafe.commissions where seller_id = s.id order by at desc limit 500) c), '[]'),
  'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'amount', p.amount, 'note', p.note, 'date', p.on_date) order by p.on_date desc, p.at desc) from ridesafe.payouts p where p.seller_id = s.id), '[]'),
  'customers', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
    select jsonb_build_object('id', p.id, 'token', p.token, 'name', p.name, 'mobile', p.mobile, 'at', p.at, 'state', 'Added') x from ridesafe.prospects p where p.seller_id = s.id and not exists (select 1 from ridesafe.riders r where r.data->>'mobile' = p.mobile)
    union all select jsonb_build_object('id', r.id, 'name', split_part(trim(r.data->>'name'), ' ', 1), 'mobile', case when exists (select 1 from ridesafe.prospects p where p.seller_id = s.id and p.mobile = r.data->>'mobile') then r.data->>'mobile' else '' end, 'at', r.created_at,
      'state', case when exists (select 1 from ridesafe.orders o where o.rider_id = r.id and o.paid_at is not null) then 'Paid' when exists (select 1 from ridesafe.orders o where o.rider_id = r.id and o.pay_ref <> '' and o.status = 'To pay') then 'Checking payment' else 'Signed up' end) from ridesafe.riders r where r.seller_id = s.id) q), '[]')) $$;
create function public.sales_login(p_mobile text, p_pin text, p_key text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare s ridesafe.sellers; k text := 'sales:' || coalesce(p_mobile, ''); begin
  if coalesce(p_key, '') !~ '^[A-Za-z0-9_-]{43}$' or coalesce(p_mobile, '') !~ '^[6-9][0-9]{9}$' then raise exception 'bad_details'; end if; if ridesafe.locked(k) then return '{"error":"locked"}'; end if;
  select * into s from ridesafe.sellers where mobile = p_mobile;
  if extensions.crypt(coalesce(p_pin, ''), coalesce(s.pin_hash, '$2a$08$abcdefghijklmnopqrstuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuu')) is distinct from s.pin_hash or s.pin_hash is null then perform ridesafe.miss(k); return '{"error":"wrong"}'; end if;
  if not s.active then return '{"error":"off"}'; end if; delete from ridesafe.locks where key = k; insert into ridesafe.seller_sessions (key_hash, seller_id) values (ridesafe.hash(p_key), s.id); return ridesafe.sales_of(s); end $$;
create function public.sales_page(p_key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$ declare s ridesafe.sellers := ridesafe.seller(p_key); begin if s.id is null then return null; end if; return ridesafe.sales_of(s); end $$;
create function public.sales_logout(p_key text) returns boolean language plpgsql volatile security definer set search_path = '' as $$ begin delete from ridesafe.seller_sessions where key_hash = ridesafe.hash(p_key); return true; end $$;
create function public.sales_add(p_key text, p_name text, p_mobile text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare s ridesafe.sellers := ridesafe.seller(p_key); n text := left(trim(coalesce(p_name, '')), 60); begin
  if s.id is null then raise exception 'not_found'; end if; if length(n) < 2 or coalesce(p_mobile, '') !~ '^[6-9][0-9]{9}$' then raise exception 'bad_details'; end if;
  if (select count(*) from ridesafe.prospects where seller_id = s.id and at > now() - interval '1 day') >= 100 then raise exception 'too_busy'; end if;
  if exists (select 1 from ridesafe.riders where data->>'mobile' = p_mobile) then raise exception 'has_account'; end if;
  delete from ridesafe.prospects where mobile = p_mobile and (at < now() - interval '90 days' or seller_id = s.id);
  begin insert into ridesafe.prospects (token, seller_id, name, mobile) values (translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/', '-_'), s.id, n, p_mobile); exception when unique_violation then raise exception 'taken'; end; return ridesafe.sales_of(s); end $$;
create function public.sales_remove(p_key text, p_id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare s ridesafe.sellers := ridesafe.seller(p_key); begin if s.id is null then raise exception 'not_found'; end if; delete from ridesafe.prospects where id = p_id and seller_id = s.id; return ridesafe.sales_of(s); end $$;
create function public.sales_pin(p_key text, p_old text, p_new text) returns text language plpgsql volatile security definer set search_path = '' as $$ declare s ridesafe.sellers := ridesafe.seller(p_key); k text; begin if s.id is null then raise exception 'not_found'; end if; k := 'sales:' || s.mobile; if ridesafe.locked(k) then return 'locked'; end if;
  if extensions.crypt(coalesce(p_old, ''), s.pin_hash) <> s.pin_hash then perform ridesafe.miss(k); return 'wrong'; end if; update ridesafe.sellers set pin_hash = ridesafe.pin(p_new) where id = s.id; delete from ridesafe.seller_sessions where seller_id = s.id and key_hash <> ridesafe.hash(p_key); return ''; end $$;
-- What the selling link fills in on the buy page.
create function public.sales_link(p_code text, p_token text) returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('code', s.code, 'seller', split_part(s.name, ' ', 1), 'name', p.name, 'mobile', p.mobile) from ridesafe.sellers s left join ridesafe.prospects p on p.seller_id = s.id and p.token = p_token and p.at > now() - interval '90 days' where s.code = upper(left(p_code, 10)) and s.active $$;

create function public.admin_sellers() returns jsonb language plpgsql stable security definer set search_path = '' as $$ begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(ridesafe.sales_of(s) || jsonb_build_object('id', s.id, 'mobile', s.mobile, 'active', s.active, 'sold', (select coalesce(sum(sale), 0) from ridesafe.commissions where seller_id = s.id)) order by s.at) from ridesafe.sellers s), '[]'); end $$;
create function public.admin_seller(p_id uuid, p_data jsonb, p_pin text) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare n text := left(trim(coalesce(p_data->>'name', '')), 60); m text := p_data->>'mobile'; k text := p_data->>'kind'; v int; c text; begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  if length(n) < 2 or coalesce(m, '') !~ '^[6-9][0-9]{9}$' or k not in ('percent','rupees') or k is null or coalesce(p_data->>'value', '') !~ '^[0-9]{1,5}$' then raise exception 'bad_seller'; end if; v := (p_data->>'value')::int; if k = 'percent' and v > 100 then raise exception 'bad_seller'; end if;
  begin if p_id is null then
      loop select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(extensions.gen_random_bytes(1), 0) % 32 + 1, 1), '') into c from generate_series(1, 5); exit when not exists (select 1 from ridesafe.sellers where code = c); end loop;
      insert into ridesafe.sellers (code, name, mobile, pin_hash, kind, value, every, active) values (c, n, m, ridesafe.pin(p_pin), k, v, coalesce(p_data->'every' = 'true', false), coalesce(p_data->'active' <> 'false', true));
    else update ridesafe.sellers set name = n, mobile = m, kind = k, value = v, every = coalesce(p_data->'every' = 'true', false), active = coalesce(p_data->'active' <> 'false', true), pin_hash = case when coalesce(p_pin, '') = '' then pin_hash else ridesafe.pin(p_pin) end where id = p_id; if not found then raise exception 'not_found'; end if;
      if coalesce(p_pin, '') <> '' or p_data->'active' = 'false' then delete from ridesafe.seller_sessions where seller_id = p_id; delete from ridesafe.locks where key = 'sales:' || m; end if; end if;
  exception when unique_violation then raise exception 'mobile_used'; end; perform ridesafe.note('Saved sales manager ' || n); return true; end $$;
create function public.admin_payout(p_id uuid, p_amount int, p_date text, p_note text) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare s ridesafe.sellers; d date := nullif(p_date, '')::date; l uuid; t text := left(trim(coalesce(p_note, '')), 150); begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if; select * into s from ridesafe.sellers where id = p_id; if s.id is null then raise exception 'not_found'; end if;
  if p_amount is null or p_amount not between 1 and 10000000 or d is null or d > ridesafe.today() then raise exception 'bad_entry'; end if;
  insert into ridesafe.ledger (kind, amount, category, note, on_date) values ('expense', p_amount, 'Commission', s.name || case when t <> '' then ', ' || t else '' end, d) returning id into l;
  insert into ridesafe.payouts (seller_id, ledger_id, amount, note, on_date) values (s.id, l, p_amount, t, d); perform ridesafe.note('Paid commission ₹' || p_amount || ' to ' || s.name); return true; end $$;
-- Removing the expense removes the payment with it, so the two always agree.
create function public.admin_payout_delete(p_id uuid) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare a int; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if; delete from ridesafe.ledger l using ridesafe.payouts p where p.id = p_id and l.id = p.ledger_id returning l.amount into a; if a is null then return false; end if; perform ridesafe.note('Deleted commission payment ₹' || a); return true; end $$;
-- For a sale made in person: says who sold it, and counts commission on orders already paid.
create function public.admin_sold_by(p_id uuid, p_seller uuid) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare w text; o ridesafe.orders; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  update ridesafe.riders set seller_id = p_seller where id = p_id and seller_id is distinct from p_seller returning data->>'plate' into w; if w is null then return false; end if;
  delete from ridesafe.commissions c using ridesafe.orders x where x.id = c.order_id and x.rider_id = p_id; for o in select * from ridesafe.orders where rider_id = p_id loop perform ridesafe.earn(o); end loop;
  perform ridesafe.note('Sold by ' || coalesce((select name from ridesafe.sellers where id = p_seller), 'nobody') || ': ' || w); return true; end $$;

do $x$ declare p text[]; d text; begin
  foreach p slice 1 in array array[
    ['public.admin_data()', $a$'refAt', o.ref_at,$a$, $a$'refAt', o.ref_at, 'seller', (select s.name from ridesafe.sellers s where s.id = r.seller_id), 'commission', (select c.amount from ridesafe.commissions c where c.order_id = o.id),$a$],
    ['public.admin_data()', $a$'paused', r.paused,$a$, $a$'paused', r.paused, 'sellerId', r.seller_id,$a$],
    ['public.admin_business()', $a$'order', l.order_id,$a$, $a$'order', l.order_id, 'payout', exists (select 1 from ridesafe.payouts y where y.ledger_id = l.id),$a$],
    ['public.admin_entry(uuid,jsonb)', $a$where id = p_id and order_id is null;$a$, $a$where id = p_id and order_id is null and not exists (select 1 from ridesafe.payouts y where y.ledger_id = p_id);$a$],
    ['public.admin_entry_delete(uuid)', $a$where l.id = p_id and ($a$, $a$where l.id = p_id and not exists (select 1 from ridesafe.payouts y where y.ledger_id = l.id) and ($a$],
    ['ridesafe.tidy()', $a$delete from ridesafe.admin_news$a$, $a$delete from ridesafe.prospects where at < now() - interval '90 days'; delete from ridesafe.admin_news$a$]
  ] loop d := pg_get_functiondef(p[1]::regprocedure); if position(p[2] in d) = 0 then raise exception 'not found in %', p[1]; end if; execute replace(d, p[2], p[3]); end loop; end $x$;
revoke execute on all functions in schema ridesafe from public, anon, authenticated;
do $x$ declare f text; begin
  foreach f in array array['sign_up(text,text,jsonb,uuid,text)','sales_login(text,text,text)','sales_page(text)','sales_logout(text)','sales_add(text,text,text)','sales_remove(text,uuid)','sales_pin(text,text,text)','sales_link(text,text)'] loop execute 'revoke execute on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated'; end loop;
  foreach f in array array['admin_sellers()','admin_seller(uuid,jsonb,text)','admin_payout(uuid,int,text,text)','admin_payout_delete(uuid)','admin_sold_by(uuid,uuid)'] loop execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated'; end loop; end $x$;
