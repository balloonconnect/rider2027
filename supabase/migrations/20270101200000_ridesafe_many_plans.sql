-- Many plans, each with its own price, renewal price, length and stickers. Every plan has every feature.
create table ridesafe.plans (id uuid primary key default gen_random_uuid(), name text not null, note text not null default '', price int not null check (price > 0), renew int not null check (renew > 0), months int not null check (months between 1 and 60), helmet int not null default 0, bike int not null default 0, car int not null default 0, small int not null default 0, best boolean not null default false, on_sale boolean not null default true, sort int not null default 0, at timestamptz not null default now());
alter table ridesafe.plans enable row level security; revoke all on ridesafe.plans from public, anon, authenticated;
insert into ridesafe.plans (name, price, renew, months, helmet, bike, car) select 'Standard', greatest(1, (data#>>'{prices,plan}')::int), greatest(1, (data#>>'{prices,renew}')::int), 12, 1, 1, 2 from ridesafe.settings where id;
alter table ridesafe.orders add column plan_id uuid references ridesafe.plans(id) on delete set null, add column months int not null default 12;
alter table ridesafe.riders add column plan_id uuid references ridesafe.plans(id) on delete set null;
create function ridesafe.plan_list(everything boolean) returns jsonb language sql stable set search_path = '' as $$ select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'note', p.note, 'price', p.price, 'renew', p.renew, 'months', p.months, 'helmet', p.helmet, 'bike', p.bike, 'car', p.car, 'small', p.small, 'best', p.best, 'on', p.on_sale) || case when everything then jsonb_build_object('sold', (select count(*) from ridesafe.orders o where o.plan_id = p.id and o.paid_at is not null)) else '{}' end order by p.sort, p.price, p.at), '[]') from ridesafe.plans p where everything or p.on_sale $$;

do $x$ declare d text; a text; begin
  d := pg_get_functiondef('ridesafe.make_order(ridesafe.riders,text,jsonb,text,text)'::regprocedure); drop function ridesafe.make_order(ridesafe.riders, text, jsonb, text, text);
  a := d; d := replace(d, $a$p_code text DEFAULT ''::text)$a$, $a$p_code text DEFAULT ''::text, p_plan uuid DEFAULT NULL::uuid)$a$); if a = d then raise exception 'step 1'; end if;
  a := d; d := replace(d, $a$c int := 0;$a$, $a$c int := 0; pl ridesafe.plans;$a$); if a = d then raise exception 'step 2'; end if;
  a := d; d := regexp_replace(d, $a$if p_kind = 'plan' then t := \(s#>>.*?names := array\['Plan for 1 year'\];\s*end if;$a$, $b$if p_kind <> 'stickers' then
    select * into pl from ridesafe.plans p where p.on_sale and (p_plan is null or p.id = p_plan) order by coalesce(p.id = r.plan_id, false) desc, p.sort, p.price, p.at limit 1; if pl.id is null then raise exception 'no_plan'; end if;
    names := array[pl.name, case when pl.months = 12 then '1 year' when pl.months % 12 = 0 then pl.months / 12 || ' years' when pl.months = 1 then '1 month' else pl.months || ' months' end]; t := case p_kind when 'plan' then pl.price else pl.renew end;
    if p_kind = 'plan' then foreach k in array array['helmet','bike','car','small'] loop n := case when (r.data->>'kind' = 'car') = (k in ('helmet','bike')) and k <> 'small' then 0 else (to_jsonb(pl)->>k)::int end;
      if n > 0 then q := q || jsonb_build_object(k, n); names := names || (n || ' × ' || case k when 'small' then 'Set of 5 small' else initcap(k) || ' sticker' end); end if; end loop; end if;
  end if;$b$); if a = d then raise exception 'step 3'; end if;
  a := d; d := replace(d, $a$discount, offer, offer_id) values$a$, $a$discount, offer, offer_id, plan_id, months) values$a$); if a = d then raise exception 'step 4'; end if;
  a := d; d := replace(d, $a$case when c > 0 then o.id end) returning$a$, $a$case when c > 0 then o.id end, pl.id, coalesce(pl.months, 12)) returning$a$); if a = d then raise exception 'step 5'; end if; execute d;
  d := pg_get_functiondef('public.place_order(text,text,jsonb,text,text)'::regprocedure); drop function public.place_order(text, text, jsonb, text, text);
  a := d; d := replace(d, $a$p_code text DEFAULT ''::text)$a$, $a$p_code text DEFAULT ''::text, p_plan uuid DEFAULT NULL::uuid)$a$); if a = d then raise exception 'step 6'; end if;
  a := d; d := replace(d, $a$left(p_code, 20))$a$, $a$left(p_code, 20), p_plan)$a$); if a = d then raise exception 'step 7'; end if; execute d;
  d := pg_get_functiondef('public.admin_new_order(uuid,text,jsonb,text)'::regprocedure); drop function public.admin_new_order(uuid, text, jsonb, text);
  a := d; d := replace(d, $a$p_address text)$a$, $a$p_address text, p_plan uuid DEFAULT NULL::uuid)$a$); if a = d then raise exception 'step 8'; end if;
  a := d; d := replace(d, $a$p_qty, p_address); perform$a$, $a$p_qty, p_address, '', p_plan); perform$a$); if a = d then raise exception 'step 9'; end if; execute d;
  -- The plan lasts as long as the plan that was bought. A refunded new plan is turned off again.
  d := pg_get_functiondef('public.admin_order(text,text,text)'::regprocedure);
  a := d; d := replace(d, $a$interval '1 year'$a$, $a$make_interval(months => o.months)$a$); if a = d then raise exception 'step 10'; end if;
  a := d; d := replace(d, $a$set paused = false, plan_ends$a$, $a$set paused = false, plan_id = coalesce(o.plan_id, plan_id), plan_ends$a$); if a = d then raise exception 'step 11'; end if;
  a := d; d := replace(d, $a$set plan_ends = null where$a$, $a$set plan_ends = null, paused = coalesce((select x.data->'trial' = 'false' from ridesafe.settings x where x.id), false) where$a$); if a = d then raise exception 'step 12'; end if; execute d;
  d := pg_get_functiondef('public.shop()'::regprocedure); a := d; d := replace(d, $a$jsonb_build_object('offers',$a$, $a$jsonb_build_object('plans', ridesafe.plan_list(false), 'offers',$a$); if a = d then raise exception 'step 13'; end if; execute d;
  d := pg_get_functiondef('public.admin_business()'::regprocedure); a := d; d := replace(d, $a$jsonb_build_object($a$ || E'\n' || $a$  'phones'$a$, $a$jsonb_build_object('plans', ridesafe.plan_list(true), 'phones'$a$); if a = d then raise exception 'step 14'; end if; execute d;
  d := pg_get_functiondef('ridesafe.mine(ridesafe.riders)'::regprocedure); a := d; d := replace(d, $a$'planOff', r.paused,$a$, $a$'planOff', r.paused, 'planId', r.plan_id,$a$); if a = d then raise exception 'step 15'; end if; execute d;
  d := pg_get_functiondef('ridesafe.check_data(jsonb)'::regprocedure); a := d; d := replace(d, $a$'planOff','newAsks'$a$, $a$'planOff','planId','newAsks'$a$); if a = d then raise exception 'step 16'; end if; execute d;
end $x$;

create function public.admin_package(p_id uuid, p_data jsonb) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare n text := left(trim(coalesce(p_data->>'name', '')), 40); k text; i uuid := p_id; live boolean := coalesce(p_data->'on' <> 'false', true); begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  foreach k in array array['price','renew','months','helmet','bike','car','small','sort'] loop if coalesce(p_data->>k, '') !~ '^[0-9]{1,5}$' then raise exception 'bad_plan'; end if; end loop;
  if n = '' or (p_data->>'price')::int < 1 or (p_data->>'renew')::int < 1 or (p_data->>'months')::int not between 1 and 60 or greatest((p_data->>'helmet')::int, (p_data->>'bike')::int, (p_data->>'car')::int, (p_data->>'small')::int) > 50 then raise exception 'bad_plan'; end if;
  if not live and not exists (select 1 from ridesafe.plans where on_sale and id is distinct from p_id) then raise exception 'last_plan'; end if;
  if i is null then insert into ridesafe.plans (name, price, renew, months) values (n, 1, 1, 12) returning id into i; end if;
  update ridesafe.plans set name = n, note = left(trim(coalesce(p_data->>'note', '')), 80), price = (p_data->>'price')::int, renew = (p_data->>'renew')::int, months = (p_data->>'months')::int, helmet = (p_data->>'helmet')::int, bike = (p_data->>'bike')::int, car = (p_data->>'car')::int, small = (p_data->>'small')::int, sort = (p_data->>'sort')::int, best = coalesce(p_data->'best' = 'true', false), on_sale = live where id = i; if not found then raise exception 'not_found'; end if;
  if p_data->'best' = 'true' then update ridesafe.plans set best = false where id <> i and best; end if; perform ridesafe.note('Saved plan ' || n || ', ₹' || (p_data->>'price')); return true; end $$;
create function public.admin_package_delete(p_id uuid) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare n text; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if; if not exists (select 1 from ridesafe.plans where on_sale and id <> p_id) then raise exception 'last_plan'; end if; delete from ridesafe.plans where id = p_id returning name into n; if n is null then return false; end if; perform ridesafe.note('Deleted plan ' || n); return true; end $$;
revoke execute on all functions in schema ridesafe from public, anon, authenticated;
revoke execute on function public.place_order(text,text,jsonb,text,text,uuid) from public; grant execute on function public.place_order(text,text,jsonb,text,text,uuid) to anon, authenticated;
revoke execute on function public.admin_new_order(uuid,text,jsonb,text,uuid), public.admin_package(uuid,jsonb), public.admin_package_delete(uuid) from public, anon; grant execute on function public.admin_new_order(uuid,text,jsonb,text,uuid), public.admin_package(uuid,jsonb), public.admin_package_delete(uuid) to authenticated;
