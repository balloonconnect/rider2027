/* An extra vehicle can have its own plan, which decides its stickers. It still ends with the first vehicle. */
create or replace function ridesafe.same_dates(rid uuid) returns void language sql set search_path = '' as $$ update ridesafe.riders e set plan_ends = m.plan_ends, plan_id = coalesce(e.plan_id, m.plan_id) from ridesafe.riders m where m.id = rid and e.account = m.id and e.active_at is not null $$;
/* Turning a vehicle on here also settles its waiting order, so the owner no longer sees the 12-hour message. */
create or replace function public.admin_give(p_id uuid, p_plan uuid, p_amount int, p_ends text, p_address text) returns text language plpgsql volatile security definer set search_path = '' as $$
declare r ridesafe.riders; m ridesafe.riders; v ridesafe.riders; o ridesafe.orders; pl ridesafe.plans; k text; i text; ref text; q jsonb := '{}'; names text[] := '{}'; more text[] := '{}'; ids uuid[]; n int; a text := trim(coalesce(p_address, '')); begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if; if p_amount is null or p_amount not between 0 and 100000 then raise exception 'bad_details'; end if;
  select * into pl from ridesafe.plans where id = p_plan; if not found then raise exception 'no_plan'; end if; select * into r from ridesafe.riders where id = p_id for update; if not found then raise exception 'not_found'; end if;
  if r.account is not null then
    m := ridesafe.main(r); if m.active_at is null or ridesafe.ended(m) then raise exception 'need_plan'; end if;
    select * into o from ridesafe.orders where rider_id = m.id and kind = 'vehicle' and status = 'To pay' and r.id = any(vehicles) order by pay_ref <> '' desc, created_at desc limit 1;
    if o.id is null and r.active_at is not null then raise exception 'running'; end if;
    if o.id is null or o.plan_id is distinct from pl.id then
      ids := coalesce(o.vehicles, array[r.id]);
      for v in select * from ridesafe.riders e where e.id = any(ids) order by e.created_at loop q := ridesafe.plus(q, ridesafe.kit(pl, v.data->>'kind')); more := more || ('Extra vehicle ' || (v.data->>'plate')); end loop;
      foreach k in array array['helmet','bike','car','small'] loop n := coalesce((q->>k)::int, 0); if n > 0 then names := names || (n || ' × ' || case k when 'small' then 'Set of 5 small' else initcap(k) || ' sticker' end); else q := q - k; end if; end loop;
      if q <> '{}'::jsonb and length(a) not between 8 and 300 then raise exception 'bad_address'; end if;
      if o.id is null then insert into ridesafe.orders (id, rider_id, kind, qty, items, total, address, plan_id, months, vehicles) values ('RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)), m.id, 'vehicle', q, array_to_string(names || more, ', '), coalesce((select (data->'prices'->>'vehicle')::int from ridesafe.settings), 249), a, pl.id, pl.months, ids) returning * into o;
      else update ridesafe.orders set qty = q, items = array_to_string(names || more, ', '), plan_id = pl.id, address = case when a <> '' then a else address end where id = o.id returning * into o; end if;
    end if;
    update ridesafe.riders set plan_id = pl.id where id = any(o.vehicles) and account = m.id;
  else
    select * into o from ridesafe.orders where rider_id = r.id and kind in ('plan','renew') and status = 'To pay' and (kind = 'plan' or r.plan_ends is not null) order by pay_ref <> '' desc, created_at desc limit 1;
    /* A running plan is settled here only when its first order is still waiting. */
    if r.active_at is not null and not ridesafe.ended(r) then if o.id is null or o.kind <> 'plan' then raise exception 'running'; end if; r.plan_ends := null; end if;
    k := case when o.kind = 'plan' or r.plan_ends is null then 'plan' else 'renew' end; if k = 'plan' then r.plan_ends := null; end if;
    if o.id is null or o.plan_id is distinct from p_plan then ref := o.pay_ref; if o.id is not null then update ridesafe.orders set status = 'Cancelled' where id = o.id; end if;
      i := ridesafe.make_order(r, k, '{}', p_address, '', p_plan); select * into o from ridesafe.orders where id = i; if coalesce(ref, '') not in ('', 'FREE') then o.pay_ref := ref; end if; end if;
  end if;
  if p_amount <> o.total then o.offer := case when p_amount = 0 then 'Given free' else 'Special price' end; end if;
  update ridesafe.orders set discount = greatest(o.total + o.discount - p_amount, 0), total = p_amount, offer = o.offer, pay_ref = case when p_amount = 0 then 'FREE' when o.pay_ref = 'FREE' then '' else o.pay_ref end where id = o.id;
  perform public.admin_order(o.id, 'Paid', null);
  if r.account is null and nullif(p_ends, '')::date is distinct from (select plan_ends from ridesafe.riders where id = r.id) then perform public.admin_plan(r.id, true, p_ends); end if;
  perform ridesafe.note('Turned on ' || o.items || ' for ' || (r.data->>'name') || case when p_amount = 0 then ', free' else ', ₹' || p_amount end); return o.id; end $$;
do $x$ declare s text := pg_get_functiondef('public.admin_data()'::regprocedure); begin if strpos(s, '''planId'', o.plan_id,') = 0 then raise exception 'not_found'; end if; execute replace(s, '''planId'', o.plan_id,', '''planId'', o.plan_id, ''vehicles'', o.vehicles,'); end $x$;
