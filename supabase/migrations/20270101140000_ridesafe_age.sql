-- Shows the age, never the date of birth, and only when the owner turns it on.
create or replace function public.scan(p_code text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r ridesafe.riders; d jsonb; p jsonb; live boolean; extra boolean; ended boolean; first text;
begin
  select * into r from ridesafe.riders where code = upper(p_code); if not found then return null; end if;
  d := r.data; p := d->'privacy'; ended := r.plan_ends is null or r.plan_ends < ridesafe.today();
  live := (d->'stopped') is distinct from 'true'::jsonb; extra := live and not ended; first := split_part(trim(d->>'name'), ' ', 1);
  return jsonb_build_object(
    'code', r.code, 'first', first, 'name', case when p->'fullName' = 'true' then d->>'name' else first end,
    'photo', case when live and p->'photo' = 'true' then d->>'photo' end,
    'plate', d->>'plate', 'vehicle', concat_ws(', ', nullif(trim(concat_ws(' ', d->>'brand', d->>'model')), ''), nullif(d->>'colour', '')), 'theme', d->>'theme',
    'contacts', case when live and p->'family' = 'true' then (select coalesce(jsonb_agg(jsonb_build_object('name', c->>'name', 'relation', c->>'relation', 'mobile', c->>'mobile') order by n), '[]'::jsonb) from jsonb_array_elements(d->'contacts') with ordinality t(c, n) where c->>'mobile' ~ '^[6-9][0-9]{9}$') else '[]'::jsonb end,
    'blood', case when live and p->'blood' = 'true' then d->>'blood' else '' end, 'allergies', case when live and p->'allergies' = 'true' then d->>'allergies' else '' end,
    'medicines', case when live and p->'medicines' = 'true' then d->>'medicines' else '' end, 'conditions', case when live and p->'medicines' = 'true' then d->>'conditions' else '' end,
    'health', case when extra and p->'health' = 'true' and jsonb_typeof(d->'health') = 'object' then d->'health' end,
    'mobile', case when extra and (p->'mobile' = 'true' or p->'message' = 'true') then d->>'mobile' else '' end,
    'showMobile', extra and coalesce(p->'mobile' = 'true', false), 'canMessage', extra and coalesce(p->'message' = 'true', false),
    'email', case when extra and p->'email' = 'true' then d->>'email' else '' end,
    'instagram', case when extra and p->'social' = 'true' then d->>'instagram' else '' end, 'facebook', case when extra and p->'social' = 'true' then d->>'facebook' else '' end,
    'link', case when extra and p->'social' = 'true' then d->>'link' else '' end, 'area', case when extra and p->'area' = 'true' then d->>'area' else '' end,
    'insuranceEnds', case when extra then d->>'insuranceEnds' else '' end,
    'age', case when live and p->'age' = 'true' and d->>'dob' ~ '^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}$' then to_char(ridesafe.today(), 'YYYY')::int - left(d->>'dob', 4)::int - (to_char(ridesafe.today(), 'MM-DD') < substr(d->>'dob', 6))::int end,
    'docs', case when extra then ridesafe.docs_for(d, 'qr') else '[]' end, 'police', extra and ridesafe.docs_for(d, 'police') <> '[]',
    'ended', ended, 'stolen', coalesce(d->'stolen' = 'true', false), 'stopped', not live);
end $$;
