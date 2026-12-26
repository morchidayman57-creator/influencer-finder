-- Helpers, business rules and triggers.
-- Errors raised here use short codes (for example 'favorites_limit') that the app translates.

-- Identity helpers. SECURITY DEFINER so that policies can call them without recursion.
create function private.is_admin(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users a where a.user_id = p_user);
$$;

create function private.is_active(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_user and p.status = 'active');
$$;

create function private.has_type(p_user uuid, p_type public.account_type) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p
    where p.id = p_user and p.account_type = p_type and p.status = 'active');
$$;

create function private.min_age(p_country text) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select r.min_age from public.eligibility_rules r where r.country = p_country), 18)::integer;
$$;

create function private.is_of_age(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_user
    and p.date_of_birth <= (current_date - make_interval(years => private.min_age(p.country)))::date);
$$;

-- The only place that decides which plan a user is on.
create function private.current_plan(p_user uuid) returns public.plan_tier
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select s.plan from public.subscriptions s
    where s.user_id = p_user and (
      (s.source = 'stripe' and s.status in ('active', 'trialing')) or
      -- Stripe is still retrying the card: keep access for a week.
      (s.source = 'stripe' and s.status = 'past_due' and s.current_period_end > now() - interval '7 days') or
      (s.source = 'manual' and s.status = 'active' and (s.current_period_end is null or s.current_period_end > now()))
    )), 'free'::public.plan_tier);
$$;

create function private.plan_limits(p_user uuid) returns public.plan_limits
language sql stable security definer set search_path = '' as $$
  select l from public.plan_limits l where l.plan = private.current_plan(p_user);
$$;

create function private.is_participant(p_conversation uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_participants cp
    where cp.conversation_id = p_conversation and cp.user_id = p_user);
$$;

-- A creator may see the company behind a conversation or proposal, or a teammate's brand.
create function private.knows_brand(p_brand uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversations c where c.brand_id = p_brand and c.creator_id = p_user)
      or exists (select 1 from public.collaboration_requests r where r.brand_id = p_brand and r.creator_id = p_user)
      or exists (select 1 from public.brand_team_members t where t.brand_id = p_brand and t.member_id = p_user);
$$;

create function private.confirmed_email(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u where u.id = p_user and u.email_confirmed_at is not null;
$$;

create function private.team_access(p_brand uuid, p_user uuid, p_edit boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.brand_team_members t
    where t.brand_id = p_brand and t.member_id = p_user and t.status = 'active'
      and (not p_edit or t.role = 'editor'))
    and (select l.campaigns from private.plan_limits(p_brand) l);
$$;

create function private.notify(p_user uuid, p_type text, p_data jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, data) values (p_user, p_type, p_data);
$$;

create function private.audit(p_action text, p_target uuid, p_metadata jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, action, target_id, metadata)
  values ((select auth.uid()), p_action, p_target, coalesce(p_metadata, '{}'));
$$;

-- updated_at ----------------------------------------------------------------
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['profiles','creator_profiles','social_accounts','social_connections','portfolio_items',
    'brand_profiles','brand_team_members','conversations','campaigns','collaboration_requests','reviews',
    'subscriptions','reports','support_requests'] loop
    execute format('create trigger touch_updated_at before update on public.%I
      for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

-- Registration --------------------------------------------------------------
-- Anyone can call the signup endpoint with any metadata, so every rule is checked here.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}');
  v_country text := upper(coalesce(m ->> 'country', ''));
  v_locale text := coalesce(m ->> 'locale', 'en');
  v_dob date;
begin
  if coalesce(m ->> 'account_type', '') not in ('creator', 'brand') then
    raise exception 'invalid_account_type';
  end if;
  if v_country !~ '^[A-Z]{2}$' then raise exception 'invalid_country'; end if;
  if coalesce(m ->> 'terms_accepted', '') <> 'true' then raise exception 'terms_required'; end if;
  begin
    v_dob := (m ->> 'date_of_birth')::date;
  exception when others then
    raise exception 'invalid_date_of_birth';
  end;
  if v_dob is null or v_dob < date '1900-01-01' then raise exception 'invalid_date_of_birth'; end if;
  if v_dob > (current_date - make_interval(years => private.min_age(v_country)))::date then
    raise exception 'underage';
  end if;

  insert into public.profiles (id, account_type, first_name, last_name, date_of_birth, country,
                               preferred_locale, terms_accepted_at)
  values (new.id, (m ->> 'account_type')::public.account_type,
          btrim(m ->> 'first_name'), btrim(m ->> 'last_name'), v_dob, v_country,
          case when v_locale in ('en', 'fr') then v_locale else 'en' end, now());

  if m ->> 'account_type' = 'creator' then
    insert into public.creator_profiles (user_id, country) values (new.id, v_country);
  else
    insert into public.brand_profiles (user_id, country) values (new.id, v_country);
  end if;

  update auth.users set raw_user_meta_data = m - 'date_of_birth' where id = new.id;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- User metadata is copied into every access token, so the birth date must not stay there. The auth server
-- keeps the original in memory and writes it back after the insert, and also copies it to the identity,
-- so it is removed on every write.
create function private.strip_birth_date() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'users' then
    new.raw_user_meta_data := new.raw_user_meta_data - 'date_of_birth';
  else
    new.identity_data := new.identity_data - 'date_of_birth';
  end if;
  return new;
end $$;
create trigger strip_birth_date before update on auth.users
  for each row execute function private.strip_birth_date();
create trigger strip_birth_date before insert or update on auth.identities
  for each row execute function private.strip_birth_date();

create function private.sync_owner_active() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.creator_profiles set owner_active = (new.status = 'active') where user_id = new.id;
  return new;
end $$;
create trigger sync_owner_active after update of status on public.profiles
  for each row when (old.status is distinct from new.status) execute function private.sync_owner_active();

-- Creator profile -----------------------------------------------------------
create function private.check_creator_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.username is distinct from old.username and new.username = any (array[
    'admin','administrator','api','support','help','login','register','dashboard','explore','pricing',
    'about','contact','privacy','terms','influencerfinder','influencer.finder','moderator','staff','security']) then
    raise exception 'username_reserved';
  end if;
  if new.is_published and not old.is_published then
    if new.username is null or new.display_name is null or char_length(coalesce(new.bio, '')) < 20
       or new.country is null
       or not exists (select 1 from public.creator_categories c where c.creator_id = new.user_id)
       or not exists (select 1 from public.social_accounts s where s.creator_id = new.user_id) then
      raise exception 'profile_incomplete';
    end if;
  end if;
  return new;
end $$;
create trigger check_creator_profile before update on public.creator_profiles
  for each row execute function private.check_creator_profile();

create function private.limit_children() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform pg_advisory_xact_lock(hashtext(tg_table_name || new.creator_id::text));
  execute format('select count(*) from public.%I where creator_id = $1', tg_table_name) into n using new.creator_id;
  if n >= tg_argv[0]::integer then raise exception 'too_many_items'; end if;
  return new;
end $$;
create trigger limit_categories before insert on public.creator_categories
  for each row execute function private.limit_children('5');
create trigger limit_portfolio before insert on public.portfolio_items
  for each row execute function private.limit_children('12');
create trigger limit_social before insert on public.social_accounts
  for each row execute function private.limit_children('10');

-- Creators can never set their own verification status. Editing synced numbers by hand downgrades them.
create function private.guard_social_account() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce((select auth.role()), '') not in ('authenticated', 'anon') then return new; end if;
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
create trigger guard_social_account before insert or update on public.social_accounts
  for each row execute function private.guard_social_account();

-- A hand-edited account no longer matches what was authorised, so its tokens go too.
create function private.drop_stale_connection() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.social_connections where social_account_id = new.id;
  return new;
end $$;
create trigger drop_stale_connection after update on public.social_accounts
  for each row when (old.verification_status in ('connected', 'verified')
    and new.verification_status in ('not_verified', 'self_reported'))
  execute function private.drop_stale_connection();

-- Favorites -----------------------------------------------------------------
create function private.check_favorite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max integer;
begin
  if not private.has_type(new.brand_id, 'brand') then raise exception 'brands_only'; end if;
  if not exists (select 1 from public.creator_profiles c where c.user_id = new.creator_id and c.is_visible) then
    raise exception 'creator_unavailable';
  end if;
  perform pg_advisory_xact_lock(hashtext('favorites' || new.brand_id::text));
  select l.max_favorites into v_max from private.plan_limits(new.brand_id) l;
  if v_max is not null and (select count(*) from public.favorites f where f.brand_id = new.brand_id) >= v_max
     and not exists (select 1 from public.favorites f
                     where f.brand_id = new.brand_id and f.creator_id = new.creator_id) then
    raise exception 'favorites_limit';
  end if;
  return new;
end $$;
create trigger check_favorite before insert on public.favorites
  for each row execute function private.check_favorite();

-- Messages ------------------------------------------------------------------
create function private.check_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max integer;
begin
  new.created_at := clock_timestamp();
  if not private.is_active(new.sender_id) then raise exception 'account_suspended'; end if;
  if exists (select 1 from public.conversation_participants cp
             where cp.conversation_id = new.conversation_id and cp.blocked_at is not null) then
    raise exception 'conversation_blocked';
  end if;
  if exists (select 1 from public.conversation_participants cp join public.profiles p on p.id = cp.user_id
             where cp.conversation_id = new.conversation_id and p.status = 'suspended') then
    raise exception 'recipient_unavailable';
  end if;
  perform pg_advisory_xact_lock(hashtext('messages' || new.sender_id::text));
  if (select count(*) from public.messages m
      where m.sender_id = new.sender_id and m.created_at > now() - interval '1 minute') >= 12 then
    raise exception 'rate_limited';
  end if;
  select l.messages_per_day into v_max from private.plan_limits(new.sender_id) l;
  if (select count(*) from public.messages m
      where m.sender_id = new.sender_id and m.created_at > now() - interval '1 day') >= v_max then
    raise exception 'messages_limit';
  end if;
  -- The same text pasted into several conversations is treated as spam.
  if char_length(new.body) >= 20 and (
      select count(distinct m.conversation_id) from public.messages m
      where m.sender_id = new.sender_id and m.conversation_id <> new.conversation_id
        and m.body = new.body and m.created_at > now() - interval '1 hour') >= 3 then
    raise exception 'duplicate_message';
  end if;
  return new;
end $$;
create trigger check_message before insert on public.messages
  for each row execute function private.check_message();

create function private.after_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.conversation_participants set last_read_at = new.created_at
    where conversation_id = new.conversation_id and user_id = new.sender_id;
  return new;
end $$;
create trigger after_message after insert on public.messages
  for each row execute function private.after_message();

-- Campaigns -----------------------------------------------------------------
create function private.check_campaign() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.brand_id <> old.brand_id then raise exception 'forbidden'; end if;
  -- After a downgrade a brand can still archive, but not run, its campaigns.
  if tg_op = 'UPDATE' and new.status = 'archived' then return new; end if;
  if not (select l.campaigns from private.plan_limits(new.brand_id) l) then
    raise exception 'business_plan_required';
  end if;
  return new;
end $$;
create trigger check_campaign before insert or update on public.campaigns
  for each row execute function private.check_campaign();

-- Collaboration requests ----------------------------------------------------
create function private.collaboration_terms(r public.collaboration_requests) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('budget', r.budget, 'currency', r.currency, 'deliverables', r.deliverables,
    'deadline', r.deadline, 'platform', r.platform, 'content_format', r.content_format,
    'description', r.description, 'additional_info', r.additional_info);
$$;

create function private.check_collaboration() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.status := 'pending';
  if not private.has_type(new.brand_id, 'brand') then raise exception 'brands_only'; end if;
  if not exists (select 1 from public.brand_profiles b where b.user_id = new.brand_id and b.company_name is not null) then
    raise exception 'brand_profile_incomplete';
  end if;
  if not exists (select 1 from public.creator_profiles c where c.user_id = new.creator_id and c.is_visible
                 and c.contact_preference <> 'closed') then
    raise exception 'creator_unavailable';
  end if;
  if not private.is_of_age(new.brand_id) or not private.is_of_age(new.creator_id) then
    raise exception 'underage';
  end if;
  if new.deadline < current_date then raise exception 'deadline_past'; end if;
  if new.campaign_id is not null and not exists (
      select 1 from public.campaigns c where c.id = new.campaign_id and c.brand_id = new.brand_id
        and c.status <> 'archived') then
    raise exception 'campaign_unavailable';
  end if;
  perform pg_advisory_xact_lock(hashtext('proposals' || new.brand_id::text));
  if (select count(*) from public.collaboration_requests r
      where r.brand_id = new.brand_id and r.created_at > now() - interval '1 day') >= 30 then
    raise exception 'rate_limited';
  end if;
  return new;
end $$;
create trigger check_collaboration before insert on public.collaboration_requests
  for each row execute function private.check_collaboration();

create function private.after_collaboration() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.collaboration_events (request_id, actor_id, from_status, to_status, terms)
  values (new.id, new.brand_id, null, 'pending', private.collaboration_terms(new));
  perform private.notify(new.creator_id, 'collaboration_received', jsonb_build_object(
    'request_id', new.id, 'campaign_name', new.campaign_name,
    'name', (select b.company_name from public.brand_profiles b where b.user_id = new.brand_id)));
  if new.campaign_id is not null then
    insert into public.campaign_creators (campaign_id, creator_id)
    values (new.campaign_id, new.creator_id) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger after_collaboration after insert on public.collaboration_requests
  for each row execute function private.after_collaboration();

-- Reviews -------------------------------------------------------------------
create function private.check_review() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.collaboration_requests;
begin
  select * into r from public.collaboration_requests where id = new.request_id;
  if r.id is null or r.status <> 'completed' or new.reviewer_id not in (r.brand_id, r.creator_id) then
    raise exception 'review_not_allowed';
  end if;
  new.reviewee_id := case when new.reviewer_id = r.brand_id then r.creator_id else r.brand_id end;
  new.hidden := false;
  return new;
end $$;
create trigger check_review before insert on public.reviews
  for each row execute function private.check_review();

create function private.after_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(new.reviewee_id, 'review_received',
    jsonb_build_object('request_id', new.request_id, 'rating', new.rating));
  return new;
end $$;
create trigger after_review after insert on public.reviews
  for each row execute function private.after_review();
