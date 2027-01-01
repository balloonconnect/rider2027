create function ridesafe.new_vehicle(m ridesafe.riders, p jsonb) returns uuid language plpgsql volatile set search_path = '' as $$
declare ks constant text[] := array['plate','kind','brand','model','colour','theme','insurer','insuranceEnds','pollutionEnds','bought','words']; d jsonb; i uuid; o ridesafe.orders;
begin
  if p is null or jsonb_typeof(p) <> 'object' or coalesce(trim(p->>'plate'), '') = '' or coalesce(p->>'kind', '') not in ('bike','car') or coalesce(trim(p->>'brand'), '') = '' then raise exception 'bad_details'; end if;
  if (select count(*) from ridesafe.riders where account = m.id) >= 9 then raise exception 'too_many'; end if;
  if exists (select 1 from ridesafe.riders x where ridesafe.root(x) = m.id and ridesafe.norm_plate(x.data->>'plate') = ridesafe.norm_plate(p->>'plate')) then raise exception 'same_plate'; end if;
  d := (m.data - ks - 'service' - 'stopped' - 'stolen' - 'docs') || coalesce((select jsonb_object_agg(k, v) from jsonb_each(p) t(k, v) where k = any(ks)), '{}')
    || jsonb_build_object('service', jsonb_build_object('km', '', 'date', '', 'history', '[]'::jsonb), 'stopped', false, 'stolen', false, 'docs', case when m.data->'docs' ? 'licence' then jsonb_build_object('licence', m.data->'docs'->'licence') else '{}' end);
  insert into ridesafe.riders (code, data, joined, police_code, account) values (ridesafe.new_code(), ridesafe.check_data(d), ridesafe.today(), m.police_code, m.id) returning id into i;
  perform ridesafe.remake(m); return i;
end $$;
/* An order that is not paid yet is made again, so its total is right after a vehicle is added or removed. */
create function ridesafe.remake(m ridesafe.riders) returns void language plpgsql volatile set search_path = '' as $$ declare o ridesafe.orders; begin
  select * into o from ridesafe.orders x where x.rider_id = m.id and x.kind in ('plan','vehicle') and x.status = 'To pay' and x.pay_ref = '' order by x.kind limit 1; if not found then return; end if;
  begin perform ridesafe.make_order(m, o.kind, '{}', o.address, coalesce((select f.code from ridesafe.offers f where f.id = o.offer_id), ''), case when o.kind = 'plan' then o.plan_id end); exception when others then delete from ridesafe.orders where id = o.id; end; end $$;
create function public.add_vehicle(p_key text, p_data jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); begin if r.id is null then raise exception 'not_found'; end if;
  perform ridesafe.new_vehicle(ridesafe.main(r), p_data); return ridesafe.mine(r); end $$;
create function public.remove_vehicle(p_key text, p_id uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); m ridesafe.riders := ridesafe.main(r); begin if r.id is null then raise exception 'not_found'; end if;
  if exists (select 1 from ridesafe.orders o where o.rider_id = m.id and o.status = 'To pay' and o.pay_ref <> '' and p_id = any(o.vehicles)) then raise exception 'waiting'; end if;
  delete from ridesafe.riders where id = p_id and account = m.id; if not found then raise exception 'not_found'; end if; perform ridesafe.remake(m); return ridesafe.mine(case when r.id = p_id then m else r end); end $$;
create function public.admin_add_vehicle(p_id uuid, p_data jsonb) returns uuid language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders; i uuid; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  select * into r from ridesafe.riders where id = p_id; if not found then raise exception 'not_found'; end if; i := ridesafe.new_vehicle(ridesafe.main(r), p_data); perform ridesafe.note('Added vehicle ' || (p_data->>'plate') || ' for ' || (r.data->>'name')); return i; end $$;

/* Someone asks to see the papers. The owner or admin answers, and the links open for 24 hours. */
create function public.ask_papers(p_code text, p_sid text, p_data jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r ridesafe.riders; n text := trim(coalesce(p_data->>'name', '')); w text := trim(coalesce(p_data->>'place', '')); tk text := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_'); i uuid;
begin
  select * into r from ridesafe.riders where code = upper(p_code); if not found then raise exception 'not_found'; end if;
  if not ridesafe.sid_ok(p_sid) then raise exception 'bad_details'; end if; if ridesafe.barred(p_sid, r.id) then return '{"error":"blocked"}'; end if;
  if not coalesce((public.scan(p_code)->>'papers')::boolean, false) then return '{"error":"off"}'; end if;
  if p_data->'ok' is distinct from 'true'::jsonb then return '{"error":"consent"}'; end if;
  if length(n) not between 2 and 60 or length(w) not between 2 and 120 or coalesce(p_data->>'mobile', '') !~ '^[6-9][0-9]{9}$' or coalesce(p_data->>'role', '') not in ('Police','Hospital','Someone else') or coalesce(p_data->>'website', '') <> '' then return '{"error":"details"}'; end if;
  delete from ridesafe.challenges c where c.id::text = p_data->>'check' and c.n::text = p_data->>'answer' and c.at > now() - interval '20 minutes'; if not found then return '{"error":"check"}'; end if;
  if ridesafe.over('pap:s:' || p_sid, 4, 60) or ridesafe.over('pap:i:' || ridesafe.caller(), 15, 60) or (select count(*) from ridesafe.papers where rider_id = r.id and at > now() - interval '1 day') >= 20 then perform ridesafe.flag('Too many requests', r.id, p_sid, 'Paper request limit reached'); return '{"error":"busy"}'; end if;
  insert into ridesafe.papers (token, rider_id, role, name, mobile, place, sid, ip, device) values (tk, r.id, p_data->>'role', n, p_data->>'mobile', w, p_sid, ridesafe.ip(), ridesafe.device()) returning id into i;
  perform ridesafe.news('papers:' || i, 'Papers asked for, ' || (r.data->>'plate'), n || ' (' || (p_data->>'role') || ') wants to see the papers. Check who they are, then allow or refuse.'); return jsonb_build_object('token', tk);
end $$;
create function public.papers_status(p_token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare q ridesafe.papers; r ridesafe.riders; l jsonb; begin select * into q from ridesafe.papers where token = p_token; if not found then return null; end if; select * into r from ridesafe.riders where id = q.rider_id;
  if q.status <> 'Allowed' then return jsonb_build_object('status', q.status); end if; if q.until < now() or ridesafe.pending(r) or r.data->'stopped' = 'true' then return '{"status":"Ended"}'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('kind', k, 'link', r.data->'docs'->k->>'link') order by o), '[]') into l from unnest(q.docs) with ordinality t(k, o) where r.data->'docs' ? k;
  update ridesafe.papers set opened_at = now() where id = q.id and opened_at is null; return jsonb_build_object('status', 'Allowed', 'docs', l, 'until', q.until); end $$;
create function ridesafe.paper_list(rid uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'role', q.role, 'name', q.name, 'mobile', q.mobile, 'place', q.place, 'status', case when q.status = 'Allowed' and q.until < now() then 'Ended' else q.status end, 'docs', q.docs, 'by', q.by_who, 'until', q.until, 'opened', q.opened_at, 'ip', q.ip, 'device', q.device, 'at', q.at, 'owner', r.data->>'name', 'ownerMobile', r.data->>'mobile', 'plate', r.data->>'plate',
    'have', (select coalesce(jsonb_agg(k), '[]') from unnest(array['licence','rc','insurance','pollution','other']) k where r.data->'docs' ? k and (rid is not null or r.data->'docs'->k->'qr' = 'true' or r.data->'docs'->k->'police' = 'true'))) order by q.at desc), '[]')
  from (select * from ridesafe.papers where rid is null or rider_id = rid order by at desc limit 200) q join ridesafe.riders r on r.id = q.rider_id $$;
/* p_docs is the list to open for 24 hours. An empty list refuses, or stops access given before. */
create function ridesafe.paper_answer(q ridesafe.papers, ks text[], who text) returns void language plpgsql volatile set search_path = '' as $$ begin
  update ridesafe.papers set status = case when ks = '{}' then 'Refused' else 'Allowed' end, docs = ks, by_who = who, until = case when ks <> '{}' then now() + interval '24 hours' end where id = q.id; end $$;
create function public.my_papers(p_key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); begin if r.id is null then raise exception 'not_found'; end if; return ridesafe.paper_list(r.id); end $$;
create function public.my_paper(p_key text, p_id uuid, p_docs jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); q ridesafe.papers; ks text[]; begin if r.id is null then raise exception 'not_found'; end if;
  select * into q from ridesafe.papers where id = p_id and rider_id = r.id; if not found then raise exception 'not_found'; end if; select coalesce(array_agg(k), '{}') into ks from jsonb_array_elements_text(p_docs) k where r.data->'docs' ? k; if jsonb_array_length(p_docs) > 0 and ks = '{}' then raise exception 'bad_details'; end if;
  perform ridesafe.paper_answer(q, ks, 'Owner'); return ridesafe.paper_list(r.id); end $$;
create function public.admin_papers() returns jsonb language plpgsql stable security definer set search_path = '' as $$ begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if; return ridesafe.paper_list(null); end $$;
/* Admin can open only the papers the owner already shares with police or everyone. */
create function public.admin_paper(p_id uuid, p_docs jsonb) returns boolean language plpgsql volatile security definer set search_path = '' as $$ declare r ridesafe.riders; q ridesafe.papers; ks text[]; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  select * into q from ridesafe.papers where id = p_id; if not found then return false; end if; select * into r from ridesafe.riders where id = q.rider_id; select coalesce(array_agg(k), '{}') into ks from jsonb_array_elements_text(p_docs) k where r.data->'docs'->k->'qr' = 'true' or r.data->'docs'->k->'police' = 'true';
  if jsonb_array_length(p_docs) > 0 and ks = '{}' then raise exception 'owner_only'; end if; perform ridesafe.paper_answer(q, ks, 'RideSafe'); perform ridesafe.note(case when ks = '{}' then 'Refused papers of ' else 'Allowed papers of ' end || (r.data->>'plate') || ' to ' || q.name || ', ' || q.role); return true; end $$;

revoke execute on all functions in schema ridesafe from public, anon, authenticated;
revoke execute on function public.scan(text), public.count_scan(text) from public, anon, authenticated;
do $x$ declare f text; begin
  foreach f in array array['add_vehicle(text,jsonb)','remove_vehicle(text,uuid)','ask_papers(text,text,jsonb)','papers_status(text)','my_papers(text)','my_paper(text,uuid,jsonb)'] loop execute 'revoke execute on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated'; end loop;
  foreach f in array array['admin_add_vehicle(uuid,jsonb)','admin_papers()','admin_paper(uuid,jsonb)'] loop execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated'; end loop; end $x$;
