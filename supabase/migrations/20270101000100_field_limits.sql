-- The forms already refuse or clean all of this. These rules hold when someone skips the forms and talks to the
-- database directly with the public key.

-- Padding was not counted, so a message could carry megabytes of spaces.
alter table public.messages add constraint message_length check (char_length(body) <= 4000);

-- Lists: how many entries, and only codes inside them.
alter table public.creator_profiles add constraint language_codes check (
  array_position(languages, null) is null and char_length(array_to_string(languages, ',')) <= 47
  and array_to_string(languages, ',') ~ '^([a-z]{2,3}(,[a-z]{2,3})*)?$');
alter table public.campaigns add constraint target_country_codes check (
  cardinality(target_countries) <= 50 and array_position(target_countries, null) is null
  and char_length(array_to_string(target_countries, ',')) <= 149
  and array_to_string(target_countries, ',') ~ '^([A-Z]{2}(,[A-Z]{2})*)?$');
alter table public.campaigns add constraint platform_count check (cardinality(platforms) <= 10);
alter table public.brand_profiles add constraint platform_count check (cardinality(preferred_platforms) <= 10);
alter table public.brand_profiles add constraint contact_email_format check (contact_email ~ '^[^[:space:]@<>"]+@[^[:space:]@<>"]+$');
alter table public.profiles add constraint timezone_format check (timezone ~ '^[A-Za-z0-9_+-]+(/[A-Za-z0-9_+-]+)*$');

-- Names: no control characters, and none that reverse the reading order to disguise a name.
do $$
declare f text[];
begin
  foreach f slice 1 in array array[
    ['profiles', 'first_name'], ['profiles', 'last_name'], ['creator_profiles', 'display_name'], ['social_accounts', 'handle'],
    ['portfolio_items', 'title'], ['brand_profiles', 'company_name'], ['campaigns', 'name'], ['collaboration_requests', 'campaign_name']] loop
    execute format($c$alter table public.%I add constraint %I check (%I !~ '[\u0001-\u001F\u007F\u202A-\u202E\u2066-\u2069]')$c$, f[1], f[2] || '_readable', f[2]);
  end loop;
end $$;

-- A link shown under the name of a social network must lead to that network.
-- Creators can never set their own verification status. Editing synced numbers by hand downgrades them.
create or replace function private.guard_social_account() returns trigger
language plpgsql set search_path = '' as $$
declare v_host text;
begin
  if coalesce((select auth.role()), '') not in ('authenticated', 'anon') then return new; end if;
  v_host := '.' || substring(lower(new.url) || '/' from '^https://([a-z0-9.-]+)[/?#]');
  if v_host is null or not (case new.platform
      when 'tiktok' then v_host like '%.tiktok.com'
      when 'instagram' then v_host like '%.instagram.com'
      when 'youtube' then v_host like '%.youtube.com' or v_host like '%.youtu.be'
      else false end) then
    raise exception 'social_url_invalid';
  end if;
  if tg_op = 'UPDATE' and old.verification_status in ('connected', 'verified')
     and (new.platform, new.handle, new.url, new.followers, new.avg_views, new.engagement_rate)
         is not distinct from (old.platform, old.handle, old.url, old.followers, old.avg_views, old.engagement_rate) then
    return new;
  end if;
  new.verification_status := case
    when new.followers is null and new.avg_views is null and new.engagement_rate is null then 'not_verified'
    else 'self_reported' end::public.verification_status;
  new.external_id := null;
  new.last_synced_at := null;
  new.stats_updated_at := now();
  return new;
end $$;
