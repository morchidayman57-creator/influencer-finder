-- INFLUENCER FINDER: core schema
create extension if not exists pg_trgm with schema extensions;

-- Internal helpers live in `private`, which PostgREST does not expose.
create schema if not exists private;

-- Nothing is reachable by API roles unless a later migration grants it.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;
alter default privileges revoke execute on functions from public;

create type public.account_type as enum ('creator', 'brand');
create type public.account_status as enum ('active', 'suspended');
create type public.social_platform as enum ('tiktok', 'instagram', 'youtube');
create type public.verification_status as enum ('not_verified', 'self_reported', 'connected', 'verified');
create type public.contact_preference as enum ('messages_and_proposals', 'proposals_only', 'closed');
create type public.moderation_status as enum ('visible', 'hidden');
create type public.plan_tier as enum ('free', 'pro', 'business');
create type public.campaign_status as enum ('draft', 'active', 'paused', 'completed', 'archived');
create type public.collaboration_status as enum ('pending', 'accepted', 'rejected', 'negotiation', 'cancelled', 'completed');
create type public.report_target as enum ('creator_profile', 'brand_profile', 'message', 'review');
create type public.report_reason as enum ('spam', 'scam', 'harassment', 'fraud', 'inappropriate', 'other');
create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
create type public.team_role as enum ('viewer', 'editor');
create type public.team_status as enum ('invited', 'active');

-- Reference data ------------------------------------------------------------
create table public.categories (
  id smallint generated always as identity primary key,
  slug text not null unique,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

create table public.plan_limits (
  plan public.plan_tier primary key,
  max_favorites integer,                 -- null = unlimited
  messages_per_day integer not null,
  conversations_per_day integer not null,
  analytics_days integer not null,       -- 0 = totals only, no time series
  advanced_search boolean not null,      -- budget and engagement filters
  extended_search boolean not null,      -- average views and authorised-data filters
  campaigns boolean not null,
  max_team_members integer not null
);

-- Minimum age per country where it differs from the default of 18.
create table public.eligibility_rules (
  country char(2) primary key,
  min_age smallint not null check (min_age >= 18)
);

-- Accounts (private data) ---------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  account_type public.account_type not null,
  first_name text not null check (char_length(first_name) between 1 and 80),
  last_name text not null check (char_length(last_name) between 1 and 80),
  date_of_birth date not null,
  country char(2) not null check (country ~ '^[A-Z]{2}$'),
  phone text check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  preferred_locale text not null default 'en' check (preferred_locale in ('en', 'fr')),
  timezone text not null default 'UTC' check (char_length(timezone) <= 64),
  currency char(3) not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  status public.account_status not null default 'active',
  terms_accepted_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_type_created_idx on public.profiles (account_type, created_at desc);
create index profiles_suspended_idx on public.profiles (status) where status = 'suspended';

-- Membership is granted by SQL only. No API role can write to this table.
create table public.admin_users (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Creators (public data) ----------------------------------------------------
create table public.creator_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9][a-z0-9_.]{2,29}$'),
  display_name text check (char_length(display_name) between 2 and 80),
  bio text check (char_length(bio) <= 1000),
  country char(2) check (country ~ '^[A-Z]{2}$'),
  languages text[] not null default '{}' check (cardinality(languages) <= 12),
  contact_preference public.contact_preference not null default 'messages_and_proposals',
  avatar_path text,
  price_min numeric(12, 2) check (price_min >= 0),
  price_max numeric(12, 2) check (price_max >= 0),
  currency char(3) not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  is_published boolean not null default false,
  moderation_status public.moderation_status not null default 'visible',
  owner_active boolean not null default true,
  is_visible boolean not null generated always as
    (is_published and owner_active and moderation_status = 'visible') stored,
  is_demo boolean not null default false,
  search_vector tsvector generated always as (
    to_tsvector('simple'::regconfig,
      coalesce(display_name, '') || ' ' || coalesce(username, '') || ' ' || coalesce(bio, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint price_range_valid check (price_min is null or price_max is null or price_min <= price_max),
  constraint avatar_in_own_folder check (avatar_path is null or avatar_path like user_id::text || '/%')
);
create index creator_profiles_visible_recent_idx on public.creator_profiles (created_at desc) where is_visible;
create index creator_profiles_country_idx on public.creator_profiles (country) where is_visible;
create index creator_profiles_price_idx on public.creator_profiles (currency, price_min) where is_visible;
create index creator_profiles_languages_idx on public.creator_profiles using gin (languages);
create index creator_profiles_search_idx on public.creator_profiles using gin (search_vector);
create index creator_profiles_name_trgm_idx on public.creator_profiles using gin (display_name extensions.gin_trgm_ops);
create index creator_profiles_username_trgm_idx on public.creator_profiles using gin (username extensions.gin_trgm_ops);

create table public.creator_categories (
  creator_id uuid not null references public.creator_profiles (user_id) on delete cascade,
  category_id smallint not null references public.categories (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (creator_id, category_id)
);
create index creator_categories_category_idx on public.creator_categories (category_id, creator_id);

create table public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creator_profiles (user_id) on delete cascade,
  platform public.social_platform not null,
  handle text not null check (char_length(handle) between 1 and 100),
  url text not null check (url ~ '^https://' and char_length(url) <= 300),
  followers bigint check (followers >= 0),
  avg_views bigint check (avg_views >= 0),
  engagement_rate numeric(5, 2) check (engagement_rate between 0 and 100),
  verification_status public.verification_status not null default 'not_verified',
  external_id text,
  stats_updated_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index social_accounts_handle_uniq on public.social_accounts (creator_id, platform, lower(handle));
create index social_accounts_creator_idx on public.social_accounts (creator_id);
create index social_accounts_followers_idx on public.social_accounts (platform, followers desc);
create unique index social_accounts_external_uniq on public.social_accounts (platform, external_id)
  where external_id is not null;

-- OAuth tokens, encrypted by the application. Service role only.
create table public.social_connections (
  social_account_id uuid primary key references public.social_accounts (id) on delete cascade,
  access_token_enc text not null,
  refresh_token_enc text,
  expires_at timestamptz,
  scopes text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creator_profiles (user_id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text check (char_length(description) <= 500),
  url text check (url ~ '^https://' and char_length(url) <= 500),
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint image_in_own_folder check (image_path is null or image_path like creator_id::text || '/%')
);
create index portfolio_items_creator_idx on public.portfolio_items (creator_id, created_at desc);

-- One row per creator, visitor and day. The visitor hash is rotated daily.
create table public.profile_views (
  creator_id uuid not null references public.creator_profiles (user_id) on delete cascade,
  view_date date not null default current_date,
  visitor_hash text not null,
  primary key (creator_id, view_date, visitor_hash)
);

-- Brands --------------------------------------------------------------------
create table public.brand_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  company_name text check (char_length(company_name) between 2 and 120),
  logo_path text,
  website text check (website ~ '^https?://' and char_length(website) <= 300),
  country char(2) check (country ~ '^[A-Z]{2}$'),
  industry text check (char_length(industry) <= 60),
  description text check (char_length(description) <= 1500),
  contact_email text check (char_length(contact_email) <= 254),
  contact_phone text check (contact_phone ~ '^\+[1-9][0-9]{6,14}$'),
  company_size text check (company_size in ('1', '2-10', '11-50', '51-200', '201-1000', '1000+')),
  preferred_platforms public.social_platform[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint logo_in_own_folder check (logo_path is null or logo_path like user_id::text || '/%')
);

create table public.brand_team_members (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brand_profiles (user_id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) <= 254),
  member_id uuid references public.profiles (id) on delete cascade,
  role public.team_role not null default 'viewer',
  status public.team_status not null default 'invited',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand_id, email)
);
create index brand_team_member_idx on public.brand_team_members (member_id);
create index brand_team_email_idx on public.brand_team_members (email);

create table public.favorites (
  brand_id uuid not null references public.brand_profiles (user_id) on delete cascade,
  creator_id uuid not null references public.creator_profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (brand_id, creator_id)
);
create index favorites_creator_idx on public.favorites (creator_id);

-- Messaging -----------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brand_profiles (user_id) on delete cascade,
  creator_id uuid not null references public.creator_profiles (user_id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand_id, creator_id)
);
create index conversations_creator_idx on public.conversations (creator_id);
create index conversations_brand_created_idx on public.conversations (brand_id, created_at desc);

create table public.conversation_participants (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz,
  blocked_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_participants_user_idx on public.conversation_participants (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);
create index messages_sender_idx on public.messages (sender_id, created_at desc);

-- Campaigns and collaborations ----------------------------------------------
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brand_profiles (user_id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  description text check (char_length(description) <= 3000),
  budget numeric(12, 2) check (budget >= 0),
  currency char(3) not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  start_date date,
  end_date date,
  target_countries text[] not null default '{}',
  target_audience text check (char_length(target_audience) <= 500),
  platforms public.social_platform[] not null default '{}',
  status public.campaign_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint campaign_dates_valid check (start_date is null or end_date is null or start_date <= end_date)
);
create index campaigns_brand_idx on public.campaigns (brand_id, status, created_at desc);

create table public.campaign_creators (
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  creator_id uuid not null references public.creator_profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (campaign_id, creator_id)
);
create index campaign_creators_creator_idx on public.campaign_creators (creator_id);

create table public.collaboration_requests (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brand_profiles (user_id) on delete cascade,
  creator_id uuid not null references public.creator_profiles (user_id) on delete cascade,
  campaign_id uuid references public.campaigns (id) on delete set null,
  campaign_name text not null check (char_length(campaign_name) between 2 and 120),
  description text not null check (char_length(description) between 10 and 3000),
  platform public.social_platform not null,
  content_format text not null check (content_format in ('video', 'short', 'post', 'story', 'live', 'other')),
  budget numeric(12, 2) not null check (budget >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  deliverables text not null check (char_length(deliverables) between 3 and 2000),
  deadline date not null,
  additional_info text check (char_length(additional_info) <= 2000),
  status public.collaboration_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index collaborations_brand_idx on public.collaboration_requests (brand_id, status, created_at desc);
create index collaborations_creator_idx on public.collaboration_requests (creator_id, status, created_at desc);
create index collaborations_campaign_idx on public.collaboration_requests (campaign_id);

create table public.collaboration_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.collaboration_requests (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  from_status public.collaboration_status,
  to_status public.collaboration_status not null,
  note text check (char_length(note) <= 1000),
  terms jsonb not null,
  created_at timestamptz not null default now()
);
create index collaboration_events_request_idx on public.collaboration_events (request_id, created_at);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.collaboration_requests (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  reviewee_id uuid not null references public.profiles (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, reviewer_id)
);
create index reviews_reviewee_idx on public.reviews (reviewee_id, created_at desc);

-- Billing -------------------------------------------------------------------
create table public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  plan public.plan_tier not null default 'free',
  status text not null default 'inactive',
  source text not null default 'stripe' check (source in ('stripe', 'manual')),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  stripe_price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  last_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Webhook idempotency. Service role only.
create table public.stripe_events (
  id text primary key,
  type text not null,
  created_at timestamptz not null default now()
);

-- Notifications, moderation, support ----------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  reported_user_id uuid references public.profiles (id) on delete set null,
  target_type public.report_target not null,
  target_id uuid not null,
  reason public.report_reason not null,
  details text check (char_length(details) <= 2000),
  evidence text,                          -- copy of the reported text, so staff never read private threads
  status public.report_status not null default 'open',
  resolution_note text check (char_length(resolution_note) <= 2000),
  handled_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_reported_user_idx on public.reports (reported_user_id);
create unique index reports_one_open_per_target on public.reports (reporter_id, target_type, target_id)
  where status in ('open', 'reviewing');

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_id uuid,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) <= 254),
  topic text not null check (topic in ('general', 'account', 'billing', 'safety', 'privacy')),
  message text not null check (char_length(message) between 10 and 4000),
  priority boolean not null default false,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_requests_queue_idx on public.support_requests (status, priority desc, created_at);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);

-- Reference rows ------------------------------------------------------------
insert into public.categories (slug, sort_order) values
  ('gaming', 1), ('lifestyle', 2), ('fashion', 3), ('beauty', 4), ('fitness', 5), ('sports', 6),
  ('technology', 7), ('education', 8), ('travel', 9), ('food', 10), ('comedy', 11), ('business', 12);

-- Mirrored in src/lib/plans.ts; an integration test checks that they agree.
insert into public.plan_limits values
  ('free',     5,    20,   5,   0,  false, false, false, 0),
  ('pro',      null, 200,  30,  30, true,  false, false, 0),
  ('business', null, 1000, 100, 90, true,  true,  true,  10);

-- DRAFT: have counsel confirm these before launch.
insert into public.eligibility_rules values ('KR', 19), ('TH', 20), ('EG', 21), ('KW', 21);
