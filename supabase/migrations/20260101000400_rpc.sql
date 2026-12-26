-- Functions the application calls.

-- Discovery -----------------------------------------------------------------
-- SECURITY INVOKER: row level security applies. Filters the caller's plan does not include are ignored here,
-- so calling the API directly gives no more than the interface does.
create function public.search_creators(
  p_query text default null,
  p_platform public.social_platform default null,
  p_country text default null,
  p_language text default null,
  p_category text default null,
  p_min_followers bigint default null,
  p_max_followers bigint default null,
  p_min_budget numeric default null,
  p_max_budget numeric default null,
  p_currency text default 'EUR',
  p_min_engagement numeric default null,
  p_min_views bigint default null,
  p_verified_only boolean default false,
  p_sort text default 'relevant',
  p_page integer default 1,
  p_page_size integer default 12
) returns table (
  user_id uuid, username text, display_name text, bio text, country char(2), languages text[],
  avatar_path text, price_min numeric, price_max numeric, currency char(3), is_demo boolean,
  created_at timestamptz, categories text[], socials jsonb, total_count bigint
)
language plpgsql stable security invoker set search_path = '' as $$
#variable_conflict use_column
declare
  l public.plan_limits := private.plan_limits((select auth.uid()));
  v_query text := nullif(btrim(left(p_query, 100)), '');
  v_like text;
  v_size integer := least(greatest(coalesce(p_page_size, 12), 1), 48);
  v_social_filter boolean;
begin
  if not l.advanced_search then
    p_min_budget := null; p_max_budget := null; p_min_engagement := null;
  end if;
  if not l.extended_search then
    p_min_views := null; p_verified_only := false;
  end if;
  v_like := '%' || replace(replace(replace(v_query, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_social_filter := p_platform is not null or p_min_followers is not null or p_max_followers is not null
    or p_min_engagement is not null or p_min_views is not null or coalesce(p_verified_only, false);

  return query
  with matched as (
    select c.user_id as id, s.followers, s.avg_views,
      case when v_query is null then 0 else
        ts_rank(c.search_vector, websearch_to_tsquery('simple'::regconfig, v_query))
        + greatest(extensions.similarity(coalesce(c.display_name, ''), v_query),
                   extensions.similarity(coalesce(c.username, ''), v_query)) end as rank,
      -- Without a keyword, relevance favours profiles a brand can act on: photo, price, engagement.
      (c.avatar_path is not null)::int + (c.price_min is not null)::int + (s.engagement is not null)::int as fullness,
      count(*) over () as total
    from public.creator_profiles c
    -- All social filters must hold for the same account.
    left join lateral (
      select max(a.followers) as followers, max(a.avg_views) as avg_views,
             max(a.engagement_rate) as engagement, count(*) as n
      from public.social_accounts a
      where a.creator_id = c.user_id
        and (p_platform is null or a.platform = p_platform)
        and (p_min_followers is null or a.followers >= p_min_followers)
        and (p_max_followers is null or a.followers < p_max_followers)
        and (p_min_engagement is null or a.engagement_rate >= p_min_engagement)
        and (p_min_views is null or a.avg_views >= p_min_views)
        and (not coalesce(p_verified_only, false) or a.verification_status = 'verified')
    ) s on true
    where c.is_visible
      and (not v_social_filter or s.n > 0)
      and (p_country is null or c.country = upper(p_country))
      and (p_language is null or c.languages @> array[lower(p_language)])
      and (p_category is null or exists (
        select 1 from public.creator_categories cc join public.categories k on k.id = cc.category_id
        where cc.creator_id = c.user_id and k.slug = p_category))
      -- No exchange rates are assumed: a budget is compared only with prices in the same currency.
      and ((p_min_budget is null and p_max_budget is null) or (
        c.currency = p_currency and c.price_min is not null
        and (p_max_budget is null or c.price_min <= p_max_budget)
        and (p_min_budget is null or coalesce(c.price_max, c.price_min) >= p_min_budget)))
      and (v_query is null
        or c.search_vector @@ websearch_to_tsquery('simple'::regconfig, v_query)
        or c.display_name ilike v_like or c.username ilike v_like)
  ), page as (
    select m.*, row_number() over (order by
        case when p_sort = 'followers' then m.followers end desc nulls last,
        case when p_sort = 'views' then m.avg_views end desc nulls last,
        case when p_sort = 'price' then (c.currency = p_currency and c.price_min is not null)::int end desc nulls last,
        case when p_sort = 'price' then c.price_min end asc nulls last,
        case when p_sort = 'recent' then c.created_at end desc nulls last,
        m.rank desc, m.fullness desc, m.followers desc nulls last, m.id) as pos
    from matched m join public.creator_profiles c on c.user_id = m.id
    order by pos
    limit v_size offset (greatest(coalesce(p_page, 1), 1) - 1) * v_size
  )
  select c.user_id, c.username, c.display_name, c.bio, c.country, c.languages, c.avatar_path,
    c.price_min, c.price_max, c.currency, c.is_demo, c.created_at,
    coalesce((select array_agg(k.slug order by k.sort_order) from public.creator_categories cc
      join public.categories k on k.id = cc.category_id where cc.creator_id = c.user_id), '{}'),
    coalesce((select jsonb_agg(jsonb_build_object('platform', a.platform, 'handle', a.handle,
        'followers', a.followers, 'avg_views', a.avg_views, 'engagement_rate', a.engagement_rate,
        'verification_status', a.verification_status) order by a.followers desc nulls last)
      from public.social_accounts a where a.creator_id = c.user_id), '[]'),
    p.total
  from page p join public.creator_profiles c on c.user_id = p.id
  order by p.pos;
end $$;

-- Counts for the landing page. Demo profiles are never counted.
create function public.platform_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('creators', count(*), 'countries', count(distinct c.country))
  from public.creator_profiles c where c.is_visible and not c.is_demo;
$$;

create function public.creator_reviews(p_creator uuid)
returns table (id uuid, rating smallint, comment text, created_at timestamptz, company_name text)
language sql stable security definer set search_path = '' as $$
  select r.id, r.rating, r.comment, r.created_at, b.company_name
  from public.reviews r
  join public.creator_profiles c on c.user_id = r.reviewee_id and c.is_visible
  join public.brand_profiles b on b.user_id = r.reviewer_id
  where r.reviewee_id = p_creator and not r.hidden
  order by r.created_at desc limit 50;
$$;

-- Messaging -----------------------------------------------------------------
create function public.start_conversation(p_creator uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  v_id uuid;
begin
  if me is null or not private.has_type(me, 'brand') then raise exception 'brands_only'; end if;
  perform pg_advisory_xact_lock(hashtext('conversations' || me::text));
  select c.id into v_id from public.conversations c where c.brand_id = me and c.creator_id = p_creator;
  if v_id is null then
    if not exists (select 1 from public.brand_profiles b where b.user_id = me and b.company_name is not null) then
      raise exception 'brand_profile_incomplete';
    end if;
    if not exists (select 1 from public.creator_profiles c where c.user_id = p_creator and c.is_visible
                   and c.contact_preference = 'messages_and_proposals') then
      raise exception 'creator_unavailable';
    end if;
    if (select count(*) from public.conversations c where c.brand_id = me and c.created_at > now() - interval '1 day')
       >= (select l.conversations_per_day from private.plan_limits(me) l) then
      raise exception 'conversations_limit';
    end if;
    insert into public.conversations (brand_id, creator_id) values (me, p_creator) returning id into v_id;
    insert into public.conversation_participants (conversation_id, user_id) values (v_id, me), (v_id, p_creator);
  end if;
  insert into public.messages (conversation_id, sender_id, body) values (v_id, me, p_body);
  return v_id;
end $$;

create function public.list_conversations()
returns table (id uuid, other_id uuid, other_name text, other_username text, other_image text, other_is_brand boolean,
  last_message text, last_message_at timestamptz, last_sender_id uuid, unread bigint,
  other_last_read_at timestamptz, blocked_by_me boolean, blocked boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, o.user_id,
    case when o.user_id = c.creator_id then cr.display_name else b.company_name end,
    case when o.user_id = c.creator_id and cr.is_visible then cr.username end,
    case when o.user_id = c.creator_id then cr.avatar_path else b.logo_path end,
    o.user_id = c.brand_id,
    m.body, m.created_at, m.sender_id,
    (select count(*) from public.messages u where u.conversation_id = c.id and u.sender_id <> me.user_id
      and u.created_at > coalesce(me.last_read_at, '-infinity')),
    o.last_read_at, me.blocked_at is not null, me.blocked_at is not null or o.blocked_at is not null
  from public.conversation_participants me
  join public.conversations c on c.id = me.conversation_id
  join public.conversation_participants o on o.conversation_id = c.id and o.user_id <> me.user_id
  join public.creator_profiles cr on cr.user_id = c.creator_id
  join public.brand_profiles b on b.user_id = c.brand_id
  left join lateral (select x.body, x.created_at, x.sender_id from public.messages x
    where x.conversation_id = c.id order by x.created_at desc limit 1) m on true
  where me.user_id = (select auth.uid())
  order by m.created_at desc nulls last;
$$;

create function public.unread_message_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.conversation_participants me
  join public.messages m on m.conversation_id = me.conversation_id and m.sender_id <> me.user_id
    and m.created_at > coalesce(me.last_read_at, '-infinity')
  where me.user_id = (select auth.uid());
$$;

create function public.mark_conversation_read(p_conversation uuid) returns void
language sql security definer set search_path = '' as $$
  update public.conversation_participants set last_read_at = clock_timestamp()
  where conversation_id = p_conversation and user_id = (select auth.uid());
$$;

create function public.set_conversation_blocked(p_conversation uuid, p_blocked boolean) returns void
language sql security definer set search_path = '' as $$
  update public.conversation_participants set blocked_at = case when p_blocked then now() end
  where conversation_id = p_conversation and user_id = (select auth.uid());
$$;

-- Collaboration workflow ----------------------------------------------------
--   creator: accept | reject | request_changes      brand: cancel | complete | (revise_collaboration)
-- p_seen is the updated_at of the version the person was looking at. Without it, someone could accept
-- terms that were revised a moment earlier.
create function public.respond_to_collaboration(p_request uuid, p_action text, p_seen timestamptz, p_note text default null)
returns public.collaboration_status
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  r public.collaboration_requests;
  v_to public.collaboration_status;
  v_note text := nullif(btrim(left(p_note, 1000)), '');
begin
  if me is null or not private.is_active(me) then raise exception 'forbidden'; end if;
  select * into r from public.collaboration_requests where id = p_request and me in (brand_id, creator_id) for update;
  if r.id is null then raise exception 'not_found'; end if;
  if r.updated_at is distinct from p_seen then raise exception 'invalid_transition'; end if;

  v_to := case
    when me = r.creator_id and p_action = 'accept' and r.status = 'pending' then 'accepted'
    when me = r.creator_id and p_action = 'reject' and r.status in ('pending', 'negotiation') then 'rejected'
    when me = r.creator_id and p_action = 'request_changes' and r.status = 'pending' then 'negotiation'
    when me = r.brand_id and p_action = 'cancel' and r.status in ('pending', 'negotiation') then 'cancelled'
    when me = r.brand_id and p_action = 'complete' and r.status = 'accepted' then 'completed'
  end;
  if v_to is null then raise exception 'invalid_transition'; end if;
  if v_to = 'negotiation' and v_note is null then raise exception 'note_required'; end if;
  -- Agreeing is a commercial commitment: both sides must be of legal age.
  if v_to = 'accepted' and not (private.is_of_age(r.creator_id) and private.is_of_age(r.brand_id)) then
    raise exception 'underage';
  end if;

  update public.collaboration_requests set status = v_to where id = r.id;
  insert into public.collaboration_events (request_id, actor_id, from_status, to_status, note, terms)
  values (r.id, me, r.status, v_to, v_note, private.collaboration_terms(r));
  perform private.notify(case when me = r.brand_id then r.creator_id else r.brand_id end,
    'collaboration_' || v_to, jsonb_build_object('request_id', r.id, 'campaign_name', r.campaign_name,
      'name', case when me = r.brand_id
        then (select b.company_name from public.brand_profiles b where b.user_id = me)
        else (select c.display_name from public.creator_profiles c where c.user_id = me) end));
  return v_to;
end $$;

-- New terms put the request back to pending, so the creator always answers the latest version.
create function public.revise_collaboration(p_request uuid, p_description text, p_budget numeric, p_currency text,
  p_deliverables text, p_deadline date, p_additional_info text default null, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  r public.collaboration_requests;
  v_from public.collaboration_status;
begin
  if me is null or not private.is_active(me) then raise exception 'forbidden'; end if;
  select * into r from public.collaboration_requests where id = p_request and brand_id = me for update;
  if r.id is null then raise exception 'not_found'; end if;
  if r.status not in ('pending', 'negotiation') then raise exception 'invalid_transition'; end if;
  if p_deadline < current_date then raise exception 'deadline_past'; end if;
  v_from := r.status;
  update public.collaboration_requests set description = p_description, budget = p_budget, currency = p_currency,
    deliverables = p_deliverables, deadline = p_deadline, additional_info = p_additional_info, status = 'pending'
  where id = r.id returning * into r;
  insert into public.collaboration_events (request_id, actor_id, from_status, to_status, note, terms)
  values (r.id, me, v_from, 'pending', nullif(btrim(left(p_note, 1000)), ''), private.collaboration_terms(r));
  perform private.notify(r.creator_id, 'collaboration_revised', jsonb_build_object('request_id', r.id,
    'campaign_name', r.campaign_name,
    'name', (select b.company_name from public.brand_profiles b where b.user_id = me)));
end $$;

-- Team ----------------------------------------------------------------------
create function public.invite_team_member(p_email text, p_role public.team_role) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  v_email text := lower(btrim(p_email));
  v_max integer;
begin
  if me is null or not private.has_type(me, 'brand') then raise exception 'brands_only'; end if;
  select l.max_team_members into v_max from private.plan_limits(me) l;
  if v_max = 0 then raise exception 'business_plan_required'; end if;
  if v_email = private.confirmed_email(me) then raise exception 'cannot_invite_self'; end if;
  perform pg_advisory_xact_lock(hashtext('team' || me::text));
  if (select count(*) from public.brand_team_members t where t.brand_id = me) >= v_max then
    raise exception 'team_limit';
  end if;
  if exists (select 1 from public.brand_team_members t where t.brand_id = me and t.email = v_email) then
    raise exception 'already_invited';
  end if;
  insert into public.brand_team_members (brand_id, email, role) values (me, v_email, p_role);
end $$;

create function public.accept_team_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or not private.has_type(me, 'brand') then raise exception 'brands_only'; end if;
  update public.brand_team_members set member_id = me, status = 'active'
  where id = p_id and status = 'invited' and email = private.confirmed_email(me);
  if not found then raise exception 'not_found'; end if;
end $$;

-- Reports -------------------------------------------------------------------
create function public.submit_report(p_type public.report_target, p_target uuid, p_reason public.report_reason,
  p_details text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  v_user uuid;
  v_evidence text;
begin
  if me is null then raise exception 'forbidden'; end if;
  if p_type = 'message' then
    select m.sender_id, m.body into v_user, v_evidence from public.messages m
    where m.id = p_target and private.is_participant(m.conversation_id, me);
  elsif p_type = 'creator_profile' then
    select c.user_id, concat_ws(E'\n', c.display_name, '@' || c.username, c.bio) into v_user, v_evidence
    from public.creator_profiles c where c.user_id = p_target and c.is_visible;
  elsif p_type = 'brand_profile' then
    select b.user_id, concat_ws(E'\n', b.company_name, b.website, b.description) into v_user, v_evidence
    from public.brand_profiles b where b.user_id = p_target and private.knows_brand(b.user_id, me);
  else
    select r.reviewer_id, r.comment into v_user, v_evidence from public.reviews r
    where r.id = p_target and not r.hidden;
  end if;
  if v_user is null or v_user = me then raise exception 'not_found'; end if;
  if (select count(*) from public.reports r where r.reporter_id = me and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited';
  end if;
  insert into public.reports (reporter_id, reported_user_id, target_type, target_id, reason, details, evidence)
  values (me, v_user, p_type, p_target, p_reason, nullif(btrim(left(p_details, 2000)), ''), v_evidence)
  on conflict do nothing;
end $$;

-- Analytics (calculated from stored rows only) -------------------------------
create function public.creator_view_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  v_days integer := (select l.analytics_days from private.plan_limits(me) l);
begin
  return jsonb_build_object(
    'last_30_days', (select count(*) from public.profile_views v
                     where v.creator_id = me and v.view_date > current_date - 30),
    'days', v_days,
    'series', case when v_days > 0 then (
      select jsonb_agg(jsonb_build_object('date', d::date, 'views', (select count(*) from public.profile_views v
        where v.creator_id = me and v.view_date = d::date)) order by d)
      from generate_series(current_date - (v_days - 1), current_date, interval '1 day') d) end);
end $$;

create function public.brand_proposal_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  l public.plan_limits := private.plan_limits(me);
begin
  return jsonb_build_object(
    'by_status', coalesce((select jsonb_object_agg(x.status, x.n) from (
      select r.status, count(*) n from public.collaboration_requests r where r.brand_id = me group by r.status) x), '{}'),
    'median_response_hours', case when l.analytics_days > 0 then (
      select round((percentile_cont(0.5) within group (order by extract(epoch from a.at - r.created_at)) / 3600)::numeric, 1)
      from public.collaboration_requests r
      join lateral (select min(e.created_at) as at from public.collaboration_events e
        where e.request_id = r.id and e.actor_id = r.creator_id) a on a.at is not null
      where r.brand_id = me) end,
    'agreed_budget', case when l.extended_search then coalesce((
      select jsonb_object_agg(x.currency, x.total) from (
        select r.currency, sum(r.budget) total from public.collaboration_requests r
        where r.brand_id = me and r.status in ('accepted', 'completed') group by r.currency) x), '{}') end,
    'by_platform', case when l.extended_search then coalesce((
      select jsonb_object_agg(x.platform, x.n) from (
        select r.platform, count(*) n from public.collaboration_requests r
        where r.brand_id = me group by r.platform) x), '{}') end);
end $$;

-- Service role only ---------------------------------------------------------
create function public.record_profile_view(p_creator uuid, p_visitor text) returns void
language sql security definer set search_path = '' as $$
  insert into public.profile_views (creator_id, visitor_hash)
  select c.user_id, p_visitor from public.creator_profiles c where c.user_id = p_creator and c.is_visible
  on conflict do nothing;
$$;

create function public.consume_rate_limit(p_key text, p_max integer, p_window_seconds integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into public.rate_limits as rl (key, window_start) values (p_key, v_start)
  on conflict (key, window_start) do update set hits = rl.hits + 1 returning rl.hits into v_hits;
  if random() < 0.01 then delete from public.rate_limits where window_start < now() - interval '1 day'; end if;
  return v_hits <= p_max;
end $$;

-- Administration. Every function checks membership itself. --------------------
create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin((select auth.uid())) then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'creators', (select count(*) from public.profiles where account_type = 'creator'),
    'brands', (select count(*) from public.profiles where account_type = 'brand'),
    'published_creators', (select count(*) from public.creator_profiles where is_visible),
    'demo_creators', (select count(*) from public.creator_profiles where is_demo),
    'suspended', (select count(*) from public.profiles where status = 'suspended'),
    'new_accounts_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'messages_7d', (select count(*) from public.messages where created_at > now() - interval '7 days'),
    'proposals_7d', (select count(*) from public.collaboration_requests where created_at > now() - interval '7 days'),
    'open_reports', (select count(*) from public.reports where status in ('open', 'reviewing')),
    'open_support', (select count(*) from public.support_requests where status = 'open'),
    'paid_subscriptions', (select count(*) from public.subscriptions where source = 'stripe' and plan <> 'free'
      and status in ('active', 'trialing', 'past_due')));
end $$;

create function public.admin_list_users(p_query text default null, p_type public.account_type default null,
  p_status public.account_status default null, p_moderation public.moderation_status default null,
  p_page integer default 1)
returns table (id uuid, email text, first_name text, last_name text, account_type public.account_type,
  status public.account_status, country char(2), plan public.plan_tier, public_name text, username text,
  is_published boolean, moderation_status public.moderation_status, is_demo boolean, is_admin boolean,
  report_count bigint, created_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_like text := '%' || replace(replace(nullif(btrim(p_query), ''), '%', '\%'), '_', '\_') || '%';
begin
  perform private.require_admin();
  return query
  select p.id, u.email::text, p.first_name, p.last_name, p.account_type, p.status, p.country,
    private.current_plan(p.id), coalesce(c.display_name, b.company_name), c.username, c.is_published,
    c.moderation_status, coalesce(c.is_demo, false), private.is_admin(p.id),
    (select count(*) from public.reports r where r.reported_user_id = p.id and r.status in ('open', 'reviewing')),
    p.created_at, count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.creator_profiles c on c.user_id = p.id
  left join public.brand_profiles b on b.user_id = p.id
  where (p_type is null or p.account_type = p_type)
    and (p_status is null or p.status = p_status)
    and (p_moderation is null or c.moderation_status = p_moderation)
    and (v_like is null or u.email ilike v_like or p.first_name || ' ' || p.last_name ilike v_like
         or c.username ilike v_like or c.display_name ilike v_like or b.company_name ilike v_like)
  order by p.created_at desc, p.id
  limit 25 offset (greatest(coalesce(p_page, 1), 1) - 1) * 25;
end $$;

create function public.admin_set_user_status(p_user uuid, p_status public.account_status, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if private.is_admin(p_user) then raise exception 'cannot_moderate_admin'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'reason_required'; end if;
  update public.profiles set status = p_status where id = p_user;
  if not found then raise exception 'not_found'; end if;
  perform private.audit(case when p_status = 'suspended' then 'user.suspend' else 'user.reinstate' end,
    p_user, jsonb_build_object('reason', left(p_reason, 1000)));
end $$;

create function public.admin_set_creator_moderation(p_user uuid, p_status public.moderation_status, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if nullif(btrim(p_reason), '') is null then raise exception 'reason_required'; end if;
  update public.creator_profiles set moderation_status = p_status where user_id = p_user;
  if not found then raise exception 'not_found'; end if;
  perform private.audit('creator.' || p_status, p_user, jsonb_build_object('reason', left(p_reason, 1000)));
  perform private.notify(p_user, 'profile_' || p_status, jsonb_build_object('reason', left(p_reason, 1000)));
end $$;

create function public.admin_set_review_hidden(p_review uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.reviews set hidden = p_hidden where id = p_review;
  if not found then raise exception 'not_found'; end if;
  perform private.audit(case when p_hidden then 'review.hide' else 'review.show' end, p_review, null);
end $$;

create function public.admin_update_report(p_report uuid, p_status public.report_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  perform private.require_admin();
  update public.reports set status = p_status, handled_by = (select auth.uid()),
    resolution_note = coalesce(nullif(btrim(p_note), ''), resolution_note)
  where id = p_report returning * into r;
  if r.id is null then raise exception 'not_found'; end if;
  perform private.audit('report.' || p_status, p_report, jsonb_build_object('note', p_note));
  if p_status in ('resolved', 'dismissed') and r.reporter_id is not null then
    perform private.notify(r.reporter_id, 'report_closed', '{}');
  end if;
end $$;

-- Complimentary access. Never replaces a live Stripe subscription.
create function public.admin_set_manual_plan(p_user uuid, p_plan public.plan_tier, p_until timestamptz default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  if exists (select 1 from public.subscriptions s where s.user_id = p_user and s.source = 'stripe'
             and s.status in ('active', 'trialing', 'past_due')) then
    raise exception 'stripe_subscription_active';
  end if;
  insert into public.subscriptions as s (user_id, plan, status, source, current_period_end)
  values (p_user, p_plan, case when p_plan = 'free' then 'inactive' else 'active' end, 'manual', p_until)
  on conflict (user_id) do update set plan = excluded.plan, status = excluded.status, source = 'manual',
    current_period_end = excluded.current_period_end, cancel_at_period_end = false,
    stripe_subscription_id = null, stripe_price_id = null;
  perform private.audit('subscription.grant', p_user, jsonb_build_object('plan', p_plan, 'until', p_until));
  perform private.notify(p_user, 'plan_granted', jsonb_build_object('plan', p_plan));
end $$;

-- For admin actions carried out by the server with the service role, such as deleting an account.
create function public.admin_log(p_action text, p_target uuid, p_metadata jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_action not in ('user.delete') then raise exception 'forbidden'; end if;
  if private.is_admin(p_target) then raise exception 'cannot_moderate_admin'; end if;
  perform private.audit(p_action, p_target, p_metadata);
end $$;

-- Who may call what ---------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function public.search_creators, public.platform_stats, public.creator_reviews to anon, authenticated;
grant execute on function public.start_conversation, public.list_conversations, public.unread_message_count,
  public.mark_conversation_read, public.set_conversation_blocked, public.respond_to_collaboration,
  public.revise_collaboration, public.invite_team_member, public.accept_team_invitation, public.submit_report,
  public.creator_view_stats, public.brand_proposal_stats, public.admin_overview, public.admin_list_users,
  public.admin_set_user_status, public.admin_set_creator_moderation, public.admin_set_review_hidden,
  public.admin_update_report, public.admin_set_manual_plan, public.admin_log to authenticated;
revoke execute on all functions in schema private from public;
