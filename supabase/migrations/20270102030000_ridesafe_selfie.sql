/* In an emergency, a live selfie opens the family's numbers at once. Everything else, and anyone suspicious, waits for Accept. */
create table ridesafe.selfies (request_id uuid primary key references ridesafe.requests(id) on delete cascade, photo text not null, at timestamptz not null default now());
alter table ridesafe.selfies enable row level security; revoke all on ridesafe.selfies from public, anon, authenticated;
alter table ridesafe.requests add column auto boolean not null default false;
/* The same browser or number that asked about 3 different owners in a day. */
create function ridesafe.roams(p_sid text, p_mobile text) returns boolean language sql stable set search_path = '' as $$ select count(distinct ridesafe.root(x)) >= 3 from ridesafe.requests q join ridesafe.riders x on x.id = q.rider_id where (q.sid = p_sid or q.mobile <> '' and q.mobile = p_mobile) and q.at > now() - interval '24 hours' $$;
revoke execute on function ridesafe.roams(text,text) from public, anon, authenticated;
create function public.my_selfie(p_key text, p_id uuid) returns text language sql stable security definer set search_path = '' as $$ select s.photo from ridesafe.selfies s join ridesafe.requests q on q.id = s.request_id where q.id = p_id and q.status <> 'Withdrawn' and q.rider_id = (ridesafe.owner(p_key)).id $$;
create function public.admin_selfie(p_id uuid) returns text language plpgsql volatile security definer set search_path = '' as $$ declare p text; begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if; select photo into p from ridesafe.selfies where request_id = p_id; if p is not null then perform ridesafe.note('Opened a selfie of a contact request'); end if; return p; end $$;
revoke execute on function public.my_selfie(text,uuid), public.admin_selfie(uuid) from public, anon, authenticated; grant execute on function public.my_selfie(text,uuid) to anon, authenticated; grant execute on function public.admin_selfie(uuid) to authenticated;
create function ridesafe.patch(f text, variadic w text[]) returns void language plpgsql set search_path = '' as $$ declare s text; i int; begin select pg_get_functiondef(p.oid) into strict s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.proname = f and n.nspname in ('public','ridesafe');
  for i in 1..array_length(w, 1) / 2 loop if strpos(s, w[i*2-1]) = 0 then raise exception 'patch % %', f, i; end if; s := replace(s, w[i*2-1], w[i*2]); end loop; execute s; end $$;
select ridesafe.patch('ask_contact', $q$show boolean;$q$, $q$show boolean; pic text := coalesce(p_data->>'selfie', '');$q$,
  $q$  delete from ridesafe.challenges c$q$, $q$  if pic <> '' and (length(pic) > 200000 or pic !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$') then return '{"error":"details"}'; end if;
  delete from ridesafe.challenges c$q$,
  $q$'location', loc,$q$, $q$'location', loc, 'selfie', pic <> '',$q$,
  $q$returning * into q;$q$, $q$returning * into q; if pic <> '' then insert into ridesafe.selfies (request_id, photo) values (q.id, pic); end if;$q$,
  $q$and not ridesafe.refused(r, p_sid, m);$q$, $q$and pic <> '' and q.reason in ('Accident','Medical emergency') and not ridesafe.refused(r, p_sid, m) and not ridesafe.roams(p_sid, m);
  if show then update ridesafe.requests set auto = true where id = q.id; end if;$q$);
select ridesafe.patch('open_page', $q$or asked.answer <> 'Accepted' and (select data->'reveal' = 'false' from ridesafe.settings where id) then$q$, $q$or asked.answer <> 'Accepted' and not asked.auto then$q$);
select ridesafe.patch('asks', $q$'status', q.status,$q$, $q$'status', q.status, 'auto', q.auto, 'selfie', q.status <> 'Withdrawn' and exists (select 1 from ridesafe.selfies s where s.request_id = q.id),$q$);
select ridesafe.patch('admin_safety', $q$'status', q.status,$q$, $q$'status', q.status, 'auto', q.auto, 'selfie', exists (select 1 from ridesafe.selfies s where s.request_id = q.id),$q$);
select ridesafe.patch('family_page', $q$'opens','consent'$q$, $q$'opens','consent','selfie'$q$);
select ridesafe.patch('tidy', $q$delete from ridesafe.hits where$q$, $q$delete from ridesafe.selfies where at < now() - interval '30 days'; delete from ridesafe.hits where$q$);
drop function ridesafe.patch(text, text[]);
update ridesafe.settings set data = data || '{"reveal":true}' where id;
