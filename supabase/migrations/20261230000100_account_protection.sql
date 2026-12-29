-- Account protection: two-step verification, sign-up tickets, session control and security notices.
-- Everything here works with the application version that is already online. The rules that need the new
-- version are in the next migration.

-- Sessions ------------------------------------------------------------------
-- Someone who turned on two-step verification has not finished signing in until the code is accepted.
-- Until then the access token says "aal1", and it opens nothing.
create function private.second_step_done() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f
                     where f.user_id = (select auth.uid()) and f.status = 'verified');
$$;

-- Runs before every Data API request, so it also covers functions, which row level security does not.
create function private.check_session() returns void
language plpgsql stable security definer set search_path = '' as $$
declare c jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
begin
  if coalesce(c ->> 'role', '') <> 'authenticated' then return; end if;
  -- An access token lives for an hour. Signing a device out must work at once.
  if c ? 'session_id' and not exists (select 1 from auth.sessions s where s.id = (c ->> 'session_id')::uuid) then
    raise sqlstate 'PT401' using message = 'session_ended';
  end if;
  if not private.second_step_done() then
    raise sqlstate 'PT403' using message = 'second_step_required';
  end if;
end $$;
revoke execute on function private.second_step_done(), private.check_session() from public;
grant execute on function private.second_step_done(), private.check_session() to anon, authenticated, service_role;
alter role authenticator set pgrst.db_pre_request = 'private.check_session';
notify pgrst, 'reload config';

-- Live updates and file storage do not go through the Data API.
create policy "Second step done" on public.messages as restrictive for all to authenticated
  using ((select private.second_step_done()));
create policy "Second step done" on public.conversation_participants as restrictive for all to authenticated
  using ((select private.second_step_done()));
create policy "Second step done" on public.notifications as restrictive for all to authenticated
  using ((select private.second_step_done()));
create policy "Second step done" on storage.objects as restrictive for all to authenticated
  using ((select private.second_step_done()));

create function public.my_sessions()
returns table (id uuid, user_agent text, created_at timestamptz, last_seen_at timestamptz, is_current boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.user_agent, s.created_at,
    greatest(s.created_at, s.refreshed_at at time zone 'UTC'),
    s.id::text = (select auth.jwt()) ->> 'session_id'
  from auth.sessions s
  where s.user_id = (select auth.uid()) and (s.not_after is null or s.not_after > now())
  order by 5 desc, 4 desc limit 50;
$$;

create function public.end_session(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions s where s.id = p_id and s.user_id = (select auth.uid());
$$;

-- Sign-up tickets -----------------------------------------------------------
-- The sign-up address of the auth server is public. A ticket, handed out by our own server once the password
-- and the limits have been checked, makes sure nobody registers around those checks.
create table private.signup_tickets (
  token_hash bytea primary key,
  email text not null,
  expires_at timestamptz not null default now() + interval '10 minutes'
);

create function public.open_signup(p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email));
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  delete from private.signup_tickets where expires_at < now();
  -- Someone may have registered this address with a password of their own and be waiting for its real owner
  -- to confirm it. An account that was never confirmed gives way to the latest registration.
  delete from auth.users u where lower(u.email) = v_email and u.email_confirmed_at is null and u.last_sign_in_at is null;
  insert into private.signup_tickets (token_hash, email) values (sha256(convert_to(v_token, 'UTF8')), v_email);
  return v_token;
end $$;

create function private.check_signup_ticket() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Direct database connections (demo data, restored backups) are already trusted.
  if session_user in ('postgres', 'supabase_admin') then return new; end if;
  delete from private.signup_tickets t
  where t.token_hash = sha256(convert_to(coalesce(new.raw_user_meta_data ->> 'signup_ticket', ''), 'UTF8'))
    and t.email = lower(new.email) and t.expires_at > now();
  if not found then raise exception 'signup_closed'; end if;
  return new;
end $$;

-- The auth server copies user metadata into tokens and identities: keep both secrets out of it.
create or replace function private.strip_birth_date() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'users' then
    new.raw_user_meta_data := new.raw_user_meta_data - array['date_of_birth', 'signup_ticket'];
  else
    new.identity_data := new.identity_data - array['date_of_birth', 'signup_ticket'];
  end if;
  return new;
end $$;

-- Recovery codes ------------------------------------------------------------
-- For people who lose the phone that shows their codes. Only hashes are stored, and each works once.
create table private.recovery_codes (
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null,
  primary key (user_id, code_hash)
);

create function public.save_recovery_codes(p_user uuid, p_hashes text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.recovery_codes where user_id = p_user;
  insert into private.recovery_codes (user_id, code_hash) select p_user, unnest(p_hashes);
end $$;

create function public.use_recovery_code(p_user uuid, p_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.recovery_codes where user_id = p_user and code_hash = p_hash;
  return found;
end $$;

-- Security notices ----------------------------------------------------------
-- Written by the database, so they appear however the change was made.
create function private.notice_account_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    perform private.notify(new.id, 'security_password', '{}');
  end if;
  if new.email is distinct from old.email then
    perform private.notify(new.id, 'security_email', '{}');
  end if;
  return new;
end $$;
create trigger notice_account_change after update on auth.users
  for each row when (old.email_confirmed_at is not null
    and (old.encrypted_password is distinct from new.encrypted_password or old.email is distinct from new.email))
  execute function private.notice_account_change();

create function private.notice_second_step() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    -- When a whole account is deleted there is nobody left to tell.
    if old.status = 'verified' and exists (select 1 from auth.users u where u.id = old.user_id) then
      perform private.notify(old.user_id, 'security_two_step_off', '{}');
    end if;
    return old;
  end if;
  if new.status = 'verified' and old.status is distinct from new.status then
    perform private.notify(new.user_id, 'security_two_step_on', '{}');
  end if;
  return new;
end $$;
create trigger notice_second_step after update or delete on auth.mfa_factors
  for each row execute function private.notice_second_step();

-- Who may call what ---------------------------------------------------------
revoke all on table private.signup_tickets, private.recovery_codes from public, anon, authenticated;
revoke execute on function private.check_signup_ticket(), private.notice_account_change(), private.notice_second_step() from public;
revoke execute on function public.my_sessions(), public.end_session(uuid), public.open_signup(text),
  public.save_recovery_codes(uuid, text[]), public.use_recovery_code(uuid, text) from public, anon, authenticated;
grant execute on function public.my_sessions(), public.end_session(uuid) to authenticated, service_role;
grant execute on function public.open_signup(text), public.save_recovery_codes(uuid, text[]),
  public.use_recovery_code(uuid, text) to service_role;
