-- One owner, many vehicles: each vehicle is its own row, and "account" points to the owner's first vehicle.
-- Nothing shows after a scan until the payment is confirmed (active_at). Helpers can ask to see papers.
alter table ridesafe.riders add column account uuid references ridesafe.riders(id) on delete cascade, add column active_at timestamptz;
create index riders_account on ridesafe.riders (account); drop index ridesafe.riders_mobile; create unique index riders_mobile on ridesafe.riders ((data->>'mobile')) where account is null;
update ridesafe.riders r set active_at = now() where r.plan_ends is not null or exists (select 1 from ridesafe.orders o where o.rider_id = r.id and o.kind <> 'stickers' and o.paid_at is not null);
alter table ridesafe.orders add column vehicles uuid[] not null default '{}'; alter table ridesafe.orders drop constraint orders_kind_check; alter table ridesafe.orders add constraint orders_kind_check check (kind in ('plan','renew','stickers','vehicle'));
update ridesafe.settings set data = jsonb_set(data, '{prices,vehicle}', '249') where id and not (data->'prices' ? 'vehicle');
alter table ridesafe.plans drop constraint plans_price_check, drop constraint plans_renew_check; alter table ridesafe.plans add constraint plans_price_check check (price >= 0), add constraint plans_renew_check check (renew >= 0);
create table ridesafe.papers (id uuid primary key default gen_random_uuid(), token text not null unique, rider_id uuid not null references ridesafe.riders(id) on delete cascade, role text not null, name text not null, mobile text not null, place text not null default '',
  status text not null default 'Waiting' check (status in ('Waiting','Allowed','Refused')), docs text[] not null default '{}', by_who text not null default '', until timestamptz, opened_at timestamptz, sent_at timestamptz, sid text not null, ip text, device text, at timestamptz not null default now());
create index papers_rider on ridesafe.papers (rider_id, at desc); alter table ridesafe.papers enable row level security; revoke all on ridesafe.papers from public, anon, authenticated;

create function ridesafe.root(r ridesafe.riders) returns uuid language sql immutable set search_path = '' as $$ select coalesce(r.account, r.id) $$;
create function ridesafe.main(r ridesafe.riders) returns ridesafe.riders language sql stable set search_path = '' as $$ select m from ridesafe.riders m where m.id = ridesafe.root(r) $$;
/* Not paid yet, or the payment is not confirmed. */
create function ridesafe.pending(r ridesafe.riders) returns boolean language sql stable set search_path = '' as $$ select r.active_at is null or (ridesafe.main(r)).active_at is null $$;
create function ridesafe.ended(r ridesafe.riders) returns boolean language sql stable set search_path = '' as $$ select r.paused or (ridesafe.main(r)).paused or coalesce(r.plan_ends < ridesafe.today(), false) $$;
/* Every paid vehicle of an owner has the same plan and end date. */
create function ridesafe.same_dates(rid uuid) returns void language sql volatile set search_path = '' as $$ update ridesafe.riders e set plan_ends = m.plan_ends, plan_id = m.plan_id from ridesafe.riders m where m.id = rid and e.account = m.id and e.active_at is not null $$;
/* Your name, family, medical details and licence are the same on every vehicle. */
create function ridesafe.spread(r ridesafe.riders) returns void language plpgsql volatile set search_path = '' as $$
declare ks constant text[] := array['name','photo','mobile','email','instagram','facebook','link','area','address','contacts','blood','allergies','medicines','conditions','health','dob','privacy'];
  c jsonb := coalesce((select jsonb_object_agg(k, v) from jsonb_each(r.data) t(k, v) where k = any(ks)), '{}'); l jsonb := case when r.data->'docs' ? 'licence' then jsonb_build_object('licence', r.data->'docs'->'licence') else '{}' end;
begin update ridesafe.riders x set data = (x.data - ks) || c || jsonb_build_object('docs', (coalesce(x.data->'docs', '{}') - 'licence') || l), updated_at = now() where ridesafe.root(x) = ridesafe.root(r) and x.id <> r.id; end $$;
create function ridesafe.kit(p ridesafe.plans, kind text) returns jsonb language sql immutable set search_path = '' as $$ select case when kind = 'car' then jsonb_build_object('car', p.car, 'small', p.small) else jsonb_build_object('helmet', p.helmet, 'bike', p.bike, 'small', p.small) end $$;
create function ridesafe.plus(a jsonb, b jsonb) returns jsonb language sql immutable set search_path = '' as $$ select coalesce(jsonb_object_agg(k, n), '{}') from (select k, sum(v::int) n from (select * from jsonb_each_text(a) union all select * from jsonb_each_text(b)) t(k, v) group by k having sum(v::int) > 0) z $$;
create or replace function ridesafe.owner(k text) returns ridesafe.riders language sql stable set search_path = '' as $$
  select r from ridesafe.sessions s join ridesafe.riders r on r.id = s.rider_id or r.account = s.rider_id where s.key_hash = ridesafe.hash(split_part(k, '~', 1)) and case when split_part(k, '~', 2) = '' then r.id = s.rider_id else r.id::text = split_part(k, '~', 2) end $$;
CREATE OR REPLACE FUNCTION ridesafe.make_order(r ridesafe.riders, p_kind text, p_qty jsonb, p_address text, p_code text DEFAULT ''::text, p_plan uuid DEFAULT NULL::uuid)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare s jsonb; q jsonb := '{}'; k text; n int; t int := 0; names text[] := '{}'; a text := trim(coalesce(p_address, '')); i text; o ridesafe.offers; c int := 0; pl ridesafe.plans; ex uuid[] := '{}'; more text[] := '{}'; v ridesafe.riders; free boolean;
begin
  select data into s from ridesafe.settings;
  if p_kind not in ('plan','renew','stickers','vehicle') or p_kind is null then raise exception 'bad_details'; end if;
  if p_kind in ('stickers','vehicle') and length(a) not between 8 and 300 then raise exception 'bad_address'; end if;
  if p_kind = 'plan' and r.plan_ends is not null or p_kind = 'renew' and r.plan_ends is null then raise exception 'bad_details'; end if;
  if p_kind in ('plan','renew') then
    select x.id into i from ridesafe.orders x where x.rider_id = r.id and x.kind = p_kind and x.status = 'To pay' and x.pay_ref <> '' limit 1; if i is not null then return i; end if;
    delete from ridesafe.orders where rider_id = r.id and status = 'To pay' and pay_ref = '' and (kind = p_kind or p_kind = 'plan' and kind = 'vehicle');
  elsif p_kind = 'vehicle' then
    if (r.active_at is null or ridesafe.ended(r)) and not exists (select 1 from ridesafe.orders x where x.rider_id = r.id and x.kind in ('plan','renew') and x.status = 'To pay' and x.pay_ref <> '') then raise exception 'need_plan'; end if;
    delete from ridesafe.orders where rider_id = r.id and kind = 'vehicle' and status = 'To pay' and pay_ref = '';
  end if;
  if p_kind <> 'stickers' then
    /* Renewing covers the vehicles that are working. Otherwise, the ones not paid for and not already in an order we are checking. */
    select coalesce(array_agg(e.id order by e.created_at), '{}') into ex from ridesafe.riders e where e.account = r.id and case when p_kind = 'renew' then e.active_at is not null else e.active_at is null and not exists (select 1 from ridesafe.orders x where x.rider_id = r.id and x.status = 'To pay' and x.pay_ref <> '' and e.id = any(x.vehicles)) end;
    if p_kind = 'vehicle' and ex = '{}' then select x.id into i from ridesafe.orders x where x.rider_id = r.id and x.kind = 'vehicle' and x.status = 'To pay' order by x.created_at desc limit 1; if i is null then raise exception 'bad_details'; end if; return i; end if;
    select * into pl from ridesafe.plans p where (p.on_sale or p_kind = 'vehicle' and p.id = r.plan_id) and (p_plan is null or p.id = p_plan) order by coalesce(p.id = r.plan_id, false) desc, p.sort, p.price, p.at limit 1; if pl.id is null then raise exception 'no_plan'; end if;
    if p_kind <> 'vehicle' then names := array[pl.name, case when pl.months = 12 then '1 year' when pl.months % 12 = 0 then pl.months / 12 || ' years' when pl.months = 1 then '1 month' else pl.months || ' months' end]; t := case p_kind when 'plan' then pl.price else pl.renew end; end if;
    if p_kind = 'plan' then q := ridesafe.plus(q, ridesafe.kit(pl, r.data->>'kind')); end if;
    for v in select * from ridesafe.riders e where e.id = any(ex) order by e.created_at loop if p_kind <> 'renew' then q := ridesafe.plus(q, ridesafe.kit(pl, v.data->>'kind')); end if; more := more || ('Extra vehicle ' || (v.data->>'plate')); end loop;
    if p_kind = 'plan' and q <> '{}'::jsonb and length(a) not between 8 and 300 then raise exception 'bad_address'; end if;
    if p_kind <> 'renew' then foreach k in array array['helmet','bike','car','small'] loop n := coalesce((q->>k)::int, 0); if n > 0 then names := names || (n || ' × ' || case k when 'small' then 'Set of 5 small' else initcap(k) || ' sticker' end); end if; end loop; end if;
  end if;
  if p_kind in ('renew','stickers') then
    foreach k in array array['helmet','bike','car','small'] loop
      n := case when p_qty->>k ~ '^[0-9]{1,2}$' then (p_qty->>k)::int else 0 end; if n > 50 then raise exception 'bad_details'; end if;
      if n > 0 then q := q || jsonb_build_object(k, n); t := t + n * (s->'prices'->>k)::int; names := names || (n || ' × ' || case k when 'small' then 'Set of 5 small' else initcap(k) || ' sticker' end); end if;
    end loop;
    if q = '{}'::jsonb and p_kind = 'stickers' then raise exception 'bad_details'; end if;
    if q <> '{}'::jsonb and length(a) not between 8 and 300 then raise exception 'bad_address'; end if;
  end if;
  if p_kind <> 'vehicle' then o := ridesafe.offer_for(p_kind, t, p_code); if o.id is not null then c := ridesafe.cut(o, t); end if; end if;
  t := t + coalesce(cardinality(ex), 0) * coalesce((s->'prices'->>'vehicle')::int, 249); names := names || more; free := t - c = 0;
  insert into ridesafe.orders (id, rider_id, kind, qty, items, total, address, discount, offer, offer_id, plan_id, months, vehicles, pay_ref, ref_at) values ('RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)), r.id, p_kind, q, array_to_string(names, ', '), t - c, a, c, case when c > 0 then o.title else '' end, case when c > 0 then o.id end, pl.id, coalesce(pl.months, 12), ex, case when free then 'FREE' else '' end, case when free then now() end) returning id into i; return i;
end $function$;
