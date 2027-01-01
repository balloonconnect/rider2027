-- Supabase refuses any update without a where clause when it comes through the API.
create or replace function public.admin_catalog(p_data jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
begin if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  if p_data is not null and jsonb_typeof(p_data) <> 'null' and (octet_length(p_data::text) > 60000 or jsonb_typeof(p_data->'bike') is distinct from 'object' or jsonb_typeof(p_data->'car') is distinct from 'object') then raise exception 'bad_details'; end if;
  update ridesafe.settings set data = data || jsonb_build_object('catalog', p_data), updated_at = now() where id = true; perform ridesafe.note('Changed the vehicle list'); return true; end $$;
create or replace function public.admin_settings(p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d jsonb; k text; pr jsonb := '{}';
begin
  if not ridesafe.is_admin() then raise exception 'not_admin'; end if;
  foreach k in array array['plan','renew','helmet','bike','car','small'] loop
    if coalesce(p_data->'prices'->>k, '') !~ '^[0-9]{1,5}$' then raise exception 'bad_price'; end if; pr := pr || jsonb_build_object(k, (p_data->'prices'->>k)::int);
  end loop;
  if coalesce(p_data->>'upi','') !~ '^([A-Za-z0-9._-]{2,64}@[A-Za-z0-9.]{2,32})?$' then raise exception 'bad_upi'; end if;
  if coalesce(p_data->>'whatsapp','') !~ '^([6-9][0-9]{9})?$' then raise exception 'bad_whatsapp'; end if;
  d := jsonb_build_object('open', coalesce(p_data->'open' = 'true', false), 'business', left(trim(coalesce(p_data->>'business','')), 60), 'upi', coalesce(p_data->>'upi', ''), 'payee', left(trim(coalesce(p_data->>'payee','')), 60),
    'whatsapp', coalesce(p_data->>'whatsapp', ''), 'email', left(trim(coalesce(p_data->>'email','')), 80), 'promo', left(trim(coalesce(p_data->>'promo','')), 120), 'prices', pr);
  if d->'open' = 'true' and (d->>'upi' = '' or d->>'payee' = '' or d->>'whatsapp' = '' or d->>'business' = '') then raise exception 'need_details'; end if;
  update ridesafe.settings set data = data || d, updated_at = now() where id = true returning data into d; perform ridesafe.note('Changed shop settings'); return d;
end $$;
