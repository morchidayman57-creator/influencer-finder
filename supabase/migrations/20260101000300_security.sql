-- Grants and Row Level Security.
-- Two gates protect each write: a column-level GRANT (which fields) and a policy (which rows).

-- Start from nothing, whatever the project's default privileges were.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Policies run as the caller, so the caller needs to execute the helpers they use.
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;
revoke execute on all functions in schema private from public;
grant execute on function private.is_admin(uuid), private.is_active(uuid),
  private.has_type(uuid, public.account_type), private.current_plan(uuid), private.plan_limits(uuid),
  private.is_participant(uuid, uuid), private.knows_brand(uuid, uuid), private.confirmed_email(uuid),
  private.team_access(uuid, uuid, boolean) to anon, authenticated, service_role;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
-- No policies on: social_connections, stripe_events, rate_limits, profile_views.
-- Those tables are reachable only by the service role and SECURITY DEFINER functions.

-- Reference data
grant select on public.categories, public.plan_limits, public.eligibility_rules to anon, authenticated;
create policy "Anyone reads categories" on public.categories for select using (true);
create policy "Anyone reads eligibility rules" on public.eligibility_rules for select using (true);
create policy "Anyone reads plan limits" on public.plan_limits for select using (true);

-- Private account data
grant select on public.profiles to authenticated;
grant update (first_name, last_name, country, phone, preferred_locale, timezone, currency)
  on public.profiles to authenticated;
create policy "Read own account" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_admin((select auth.uid())));
create policy "Update own account" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and status = 'active') with check (id = (select auth.uid()));

grant select on public.admin_users to authenticated;
create policy "Read own admin membership" on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()));

-- Creator profiles (public once published)
grant select on public.creator_profiles to anon, authenticated;
grant update (username, display_name, bio, country, languages, contact_preference, avatar_path,
  price_min, price_max, currency, is_published) on public.creator_profiles to authenticated;
create policy "Anyone reads visible creators" on public.creator_profiles for select using (is_visible);
create policy "Read own creator profile" on public.creator_profiles for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin((select auth.uid())));
create policy "Update own creator profile" on public.creator_profiles for update to authenticated
  using (user_id = (select auth.uid()) and private.is_active((select auth.uid())))
  with check (user_id = (select auth.uid()));

-- Creator child tables share one shape: public with a visible creator, writable by the owner.
do $$ declare t text; begin
  foreach t in array array['creator_categories', 'social_accounts', 'portfolio_items'] loop
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant delete on public.%I to authenticated', t);
    execute format($p$create policy "Read with visible creator" on public.%I for select using (
      exists (select 1 from public.creator_profiles c where c.user_id = creator_id))$p$, t);
    execute format($p$create policy "Owner inserts" on public.%I for insert to authenticated with check (
      creator_id = (select auth.uid()) and private.has_type((select auth.uid()), 'creator'))$p$, t);
    execute format($p$create policy "Owner deletes" on public.%I for delete to authenticated using (
      creator_id = (select auth.uid()))$p$, t);
  end loop;
  foreach t in array array['social_accounts', 'portfolio_items'] loop
    execute format($p$create policy "Owner updates" on public.%I for update to authenticated
      using (creator_id = (select auth.uid()) and private.is_active((select auth.uid())))
      with check (creator_id = (select auth.uid()))$p$, t);
  end loop;
end $$;
grant insert (creator_id, category_id) on public.creator_categories to authenticated;
grant insert (creator_id, platform, handle, url, followers, avg_views, engagement_rate),
      update (platform, handle, url, followers, avg_views, engagement_rate) on public.social_accounts to authenticated;
grant insert (creator_id, title, description, url, image_path),
      update (title, description, url, image_path) on public.portfolio_items to authenticated;

-- Brand profiles (shared only with creators the brand has contacted)
grant select on public.brand_profiles to authenticated;
grant update (company_name, logo_path, website, country, industry, description, contact_email, contact_phone,
  company_size, preferred_platforms) on public.brand_profiles to authenticated;
create policy "Read own or known brand" on public.brand_profiles for select to authenticated
  using (user_id = (select auth.uid()) or private.knows_brand(user_id, (select auth.uid()))
         or private.is_admin((select auth.uid())));
create policy "Update own brand" on public.brand_profiles for update to authenticated
  using (user_id = (select auth.uid()) and private.is_active((select auth.uid())))
  with check (user_id = (select auth.uid()));

-- Team. Invitations are created and accepted through functions.
grant select, delete on public.brand_team_members to authenticated;
grant update (role) on public.brand_team_members to authenticated;
create policy "Read team" on public.brand_team_members for select to authenticated
  using (brand_id = (select auth.uid()) or member_id = (select auth.uid())
         or (status = 'invited' and email = (select private.confirmed_email((select auth.uid())))));
create policy "Owner changes roles" on public.brand_team_members for update to authenticated
  using (brand_id = (select auth.uid()) and private.is_active((select auth.uid())))
  with check (brand_id = (select auth.uid()));
create policy "Owner removes, member leaves" on public.brand_team_members for delete to authenticated
  using (brand_id = (select auth.uid()) or member_id = (select auth.uid())
         or (status = 'invited' and email = (select private.confirmed_email((select auth.uid())))));

-- Favorites
grant select, delete on public.favorites to authenticated;
grant insert (brand_id, creator_id) on public.favorites to authenticated;
create policy "Read own favorites" on public.favorites for select to authenticated
  using (brand_id = (select auth.uid()));
create policy "Add own favorites" on public.favorites for insert to authenticated
  with check (brand_id = (select auth.uid()));
create policy "Remove own favorites" on public.favorites for delete to authenticated
  using (brand_id = (select auth.uid()));

-- Messaging. Admins have no access here: reports carry a copy of the reported text.
grant select on public.conversations, public.conversation_participants, public.messages to authenticated;
grant insert (conversation_id, sender_id, body) on public.messages to authenticated;
create policy "Participants read conversations" on public.conversations for select to authenticated
  using ((select auth.uid()) in (brand_id, creator_id));
create policy "Participants read participants" on public.conversation_participants for select to authenticated
  using (private.is_participant(conversation_id, (select auth.uid())));
create policy "Participants read messages" on public.messages for select to authenticated
  using (private.is_participant(conversation_id, (select auth.uid())));
create policy "Participants send messages" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and private.is_participant(conversation_id, (select auth.uid())));

-- Campaigns
grant select, delete on public.campaigns, public.campaign_creators to authenticated;
grant insert (brand_id, name, description, budget, currency, start_date, end_date, target_countries,
        target_audience, platforms, status),
      update (name, description, budget, currency, start_date, end_date, target_countries,
        target_audience, platforms, status) on public.campaigns to authenticated;
grant insert (campaign_id, creator_id) on public.campaign_creators to authenticated;
create policy "Brand and team read campaigns" on public.campaigns for select to authenticated
  using (brand_id = (select auth.uid()) or private.team_access(brand_id, (select auth.uid()), false));
create policy "Brand creates campaigns" on public.campaigns for insert to authenticated
  with check (brand_id = (select auth.uid()) and private.has_type((select auth.uid()), 'brand'));
create policy "Brand and editors update campaigns" on public.campaigns for update to authenticated
  using ((brand_id = (select auth.uid()) or private.team_access(brand_id, (select auth.uid()), true))
         and private.is_active((select auth.uid())));
create policy "Brand deletes drafts" on public.campaigns for delete to authenticated
  using (brand_id = (select auth.uid()) and status = 'draft');
create policy "Read campaign creators" on public.campaign_creators for select to authenticated
  using (exists (select 1 from public.campaigns c where c.id = campaign_id));
create policy "Add campaign creators" on public.campaign_creators for insert to authenticated
  with check (private.is_active((select auth.uid())) and exists (select 1 from public.campaigns c
    where c.id = campaign_id and c.status <> 'archived'
      and (c.brand_id = (select auth.uid()) and (select l.campaigns from private.plan_limits(c.brand_id) l)
           or private.team_access(c.brand_id, (select auth.uid()), true)))
    and exists (select 1 from public.creator_profiles p where p.user_id = creator_id and p.is_visible));
create policy "Remove campaign creators" on public.campaign_creators for delete to authenticated
  using (exists (select 1 from public.campaigns c where c.id = campaign_id
      and (c.brand_id = (select auth.uid()) or private.team_access(c.brand_id, (select auth.uid()), true))));

-- Collaboration requests. Status changes go through functions, so there is no UPDATE grant.
grant select on public.collaboration_requests, public.collaboration_events to authenticated;
grant insert (brand_id, creator_id, campaign_id, campaign_name, description, platform, content_format, budget,
  currency, deliverables, deadline, additional_info) on public.collaboration_requests to authenticated;
create policy "Parties and team read requests" on public.collaboration_requests for select to authenticated
  using ((select auth.uid()) in (brand_id, creator_id)
         or (campaign_id is not null and private.team_access(brand_id, (select auth.uid()), false)));
create policy "Brand sends requests" on public.collaboration_requests for insert to authenticated
  with check (brand_id = (select auth.uid()));
create policy "Read history with request" on public.collaboration_events for select to authenticated
  using (exists (select 1 from public.collaboration_requests r where r.id = request_id));

-- Reviews
grant select on public.reviews to authenticated;
grant insert (request_id, reviewer_id, reviewee_id, rating, comment) on public.reviews to authenticated;
create policy "Read own reviews" on public.reviews for select to authenticated
  using ((select auth.uid()) in (reviewer_id, reviewee_id) or private.is_admin((select auth.uid())));
create policy "Write own review" on public.reviews for insert to authenticated
  with check (reviewer_id = (select auth.uid()) and private.is_active((select auth.uid())));

-- Billing: readable by the owner, written only by the webhook (service role).
grant select on public.subscriptions to authenticated;
create policy "Read own subscription" on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin((select auth.uid())));

-- Notifications
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "Read own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Mark own notifications" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Delete own notifications" on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

-- Moderation and support
grant select on public.reports, public.audit_logs, public.support_requests to authenticated;
grant update (status) on public.support_requests to authenticated;
create policy "Admins read reports" on public.reports for select to authenticated
  using (private.is_admin((select auth.uid())));
create policy "Admins read audit log" on public.audit_logs for select to authenticated
  using (private.is_admin((select auth.uid())));
create policy "Admins read support requests" on public.support_requests for select to authenticated
  using (private.is_admin((select auth.uid())));
create policy "Admins close support requests" on public.support_requests for update to authenticated
  using (private.is_admin((select auth.uid()))) with check (private.is_admin((select auth.uid())));

-- Storage -------------------------------------------------------------------
-- Public buckets hold profile images only. Each user writes to a folder named after their own id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars',   'avatars',   true, 4194304, array['image/jpeg', 'image/png', 'image/webp']),
  ('logos',     'logos',     true, 4194304, array['image/jpeg', 'image/png', 'image/webp']),
  ('portfolio', 'portfolio', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars', 'logos', 'portfolio')
    and (storage.foldername(name))[1] = (select auth.uid())::text and private.is_active((select auth.uid())));
create policy "Read own folder" on storage.objects for select to authenticated
  using (bucket_id in ('avatars', 'logos', 'portfolio')
    and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Delete from own folder" on storage.objects for delete to authenticated
  using (bucket_id in ('avatars', 'logos', 'portfolio')
    and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Realtime (rows are still filtered by the policies above) --------------------
alter publication supabase_realtime add table public.messages, public.conversation_participants, public.notifications;
