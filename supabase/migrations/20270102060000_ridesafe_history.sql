/* A live selfie opens the family's numbers for every reason, so nobody accepts or declines. Someone who asks about 3 owners in a day still gets no number. */
create function ridesafe.patch(f text, variadic w text[]) returns void language plpgsql set search_path = '' as $$ declare s text; i int; begin select pg_get_functiondef(p.oid) into strict s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.proname = f and n.nspname in ('public','ridesafe');
  for i in 1..array_length(w, 1) / 2 loop if strpos(s, w[i*2-1]) = 0 then raise exception 'patch % %', f, i; end if; s := replace(s, w[i*2-1], w[i*2]); end loop; execute s; end $$;
select ridesafe.patch('ask_contact', $q$ and q.reason in ('Accident','Medical emergency') and not ridesafe.refused(r, p_sid, m)$q$, '');
select ridesafe.patch('open_page', $q$or ridesafe.refused(r, p_sid, asked.mobile) or asked.answer$q$, $q$or asked.answer$q$);
select ridesafe.patch('my_request', $q$if p_do in ('Accept','Decline') then if not exists (select 1 from ridesafe.requests where id = p_id and rider_id = r.id) then raise exception 'not_found'; end if; perform ridesafe.answer(p_id, p_do = 'Accept', 'Owner'); end if; $q$, '');
select ridesafe.patch('admin_selfie', $q$if p is not null then perform ridesafe.note('Opened a selfie of a contact request'); end if; $q$, '');
drop function ridesafe.patch(text, text[]);
create or replace function public.ask_status(p_token text) returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('told', told, 'status', status) from ridesafe.requests where token = p_token $$;
drop function public.admin_request(uuid,boolean); drop function ridesafe.answer(uuid,boolean,text); drop function ridesafe.refused(ridesafe.riders,text,text);
/* Every time a page was opened or the family was asked for in the last 30 days, put together by IP address. */
create function ridesafe.history(p_root uuid) returns jsonb language sql stable set search_path = '' as $$
  with e as (
    select v.at, v.ip, v.sid, v.device, r.data->>'plate' plate, '' reason, '' who from ridesafe.visits v join ridesafe.riders r on r.id = v.rider_id where v.at > now() - interval '30 days' and (p_root is null or r.id = p_root or r.account = p_root)
    union all select q.at, q.ip, q.sid, q.device, r.data->>'plate', q.reason, case when q.status = 'Withdrawn' then '' else q.name end from ridesafe.requests q join ridesafe.riders r on r.id = q.rider_id where q.at > now() - interval '30 days' and (p_root is null or r.id = p_root or r.account = p_root)),
  k as (select *, coalesce(nullif(nullif(ip, ''), 'unknown'), 'browser ' || left(sid, 6)) g from e), n as (select *, row_number() over (partition by g order by at desc) i from k)
  select coalesce(jsonb_agg(x order by x->>'last' desc), '[]') from (select jsonb_build_object('ip', g, 'opens', count(*) filter (where reason = ''), 'asks', count(*) filter (where reason <> ''), 'browsers', count(distinct nullif(sid, '')), 'vehicles', count(distinct plate), 'first', min(at), 'last', max(at),
    'times', jsonb_agg(jsonb_build_object('at', at, 'plate', plate, 'device', coalesce(device, ''), 'browser', left(sid, 6), 'reason', reason, 'who', who) order by at desc) filter (where i <= 100)) x from n group by g order by max(at) desc limit 200) z $$;
revoke execute on function ridesafe.history(uuid) from public, anon, authenticated;
create function public.my_history(p_key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$ declare r ridesafe.riders := ridesafe.owner(p_key); begin if r.id is null then raise exception 'not_found'; end if; return ridesafe.history(ridesafe.root(r)); end $$;
create function public.admin_history() returns jsonb language plpgsql stable security definer set search_path = '' as $$ begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if; return ridesafe.history(null); end $$;
revoke execute on function public.my_history(text), public.admin_history() from public, anon, authenticated; grant execute on function public.my_history(text) to anon, authenticated; grant execute on function public.admin_history() to authenticated;
