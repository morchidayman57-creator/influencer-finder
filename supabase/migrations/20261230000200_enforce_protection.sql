-- Rules that need the application version released together with the previous migration.

-- Registration only through our own server.
create trigger check_signup_ticket before insert on auth.users
  for each row execute function private.check_signup_ticket();

-- An administrator has administrator rights only in a session opened with two-step verification.
create or replace function private.is_admin(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users a where a.user_id = p_user)
    and (p_user is distinct from (select auth.uid()) or coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2');
$$;

-- Pictures are checked, re-encoded and stored by our server. Sending a file straight to storage would skip that.
drop policy "Upload to own folder" on storage.objects;
