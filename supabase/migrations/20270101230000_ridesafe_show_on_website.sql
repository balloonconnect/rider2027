/* A plan can be hidden from the website and still be given by the admin, at full price, at a discount or free. */
create function public.admin_plan_show(p_id uuid, p_on boolean) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare n text; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  if p_on is null then raise exception 'bad_plan'; end if; if not p_on and not exists (select 1 from ridesafe.plans where on_sale and id <> p_id) then raise exception 'last_plan'; end if;
  update ridesafe.plans set on_sale = p_on where id = p_id returning name into n; if n is null then return false; end if; perform ridesafe.note(case when p_on then 'Showed plan ' else 'Hid plan ' end || n || case when p_on then ' on the website' else ' from the website' end); return true; end $$;
do $x$ declare s text := pg_get_functiondef('ridesafe.make_order(ridesafe.riders,text,jsonb,text,text,uuid)'::regprocedure); begin if strpos(s, '(p.on_sale or p_kind') = 0 then raise exception 'not_found'; end if; execute replace(s, '(p.on_sale or p_kind', '(p.on_sale or p_plan is not null and ridesafe.is_admin() or p_kind'); end $x$;
/* Starts a plan for an owner who is waiting or whose plan has ended. The amount received goes to Income through the order. */
create function public.admin_give(p_id uuid, p_plan uuid, p_amount int, p_ends text, p_address text) returns text language plpgsql volatile security definer set search_path = '' as $$
declare r ridesafe.riders; o ridesafe.orders; k text; i text; ref text; begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if; if p_amount is null or p_amount not between 0 and 100000 or p_plan is null then raise exception 'bad_details'; end if;
  select * into r from ridesafe.riders where id = p_id for update; if not found or r.account is not null then raise exception 'not_found'; end if; if r.active_at is not null and not ridesafe.ended(r) then raise exception 'running'; end if;
  k := case when r.plan_ends is null then 'plan' else 'renew' end;
  select * into o from ridesafe.orders where rider_id = r.id and kind = k and status = 'To pay' order by pay_ref <> '' desc, created_at desc limit 1;
  if o.id is null or o.plan_id is distinct from p_plan then ref := o.pay_ref; if o.id is not null then update ridesafe.orders set status = 'Cancelled' where id = o.id; end if;
    i := ridesafe.make_order(r, k, '{}', p_address, '', p_plan); select * into o from ridesafe.orders where id = i; if coalesce(ref, '') not in ('', 'FREE') then o.pay_ref := ref; end if; end if;
  if p_amount <> o.total then o.offer := case when p_amount = 0 then 'Given free' else 'Special price' end; end if;
  update ridesafe.orders set discount = greatest(o.total + o.discount - p_amount, 0), total = p_amount, offer = o.offer, pay_ref = case when p_amount = 0 then 'FREE' when o.pay_ref = 'FREE' then '' else o.pay_ref end where id = o.id;
  perform public.admin_order(o.id, 'Paid', null); if nullif(p_ends, '')::date is distinct from (select plan_ends from ridesafe.riders where id = r.id) then perform public.admin_plan(r.id, true, p_ends); end if;
  perform ridesafe.note('Turned on ' || o.items || ' for ' || (r.data->>'name') || case when p_amount = 0 then ', free' else ', ₹' || p_amount end); return o.id; end $$;
do $x$ declare f text; begin foreach f in array array['public.admin_plan_show(uuid,boolean)','public.admin_give(uuid,uuid,int,text,text)'] loop execute format('revoke execute on function %s from public, anon', f); execute format('grant execute on function %s to authenticated', f); end loop; end $x$;
do $x$ declare s text := pg_get_functiondef('public.admin_data()'::regprocedure); begin if strpos(s, '''riderId'', r.id,') = 0 then raise exception 'not_found'; end if; execute replace(s, '''riderId'', r.id,', '''riderId'', r.id, ''planId'', o.plan_id,'); end $x$;
