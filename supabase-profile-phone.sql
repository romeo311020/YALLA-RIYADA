-- YALLA RIYADA — Optional profile phone
-- Run once in Supabase Dashboard > SQL Editor.
-- This column stores contact information only. It is not used by Phone Auth.

alter table public.profiles
  add column if not exists phone text;

alter table public.profiles
  drop constraint if exists profiles_phone_format_check;

alter table public.profiles
  add constraint profiles_phone_format_check
  check (
    phone is null
    or btrim(phone) = ''
    or (
      phone ~ '^(01[0125][0-9]{8}|[+][1-9][0-9]{7,14})$'
    )
  );

-- Users may read and update only their own profile, while admins keep existing management access.
drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile"
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile"
  for insert to authenticated
  with check (id = (select auth.uid()));

-- Prevent profile updates from changing account role or identity columns.
create or replace function public.protect_profile_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    if new.id is distinct from old.id
      or new.role is distinct from old.role
      or new.email is distinct from old.email
      or new.created_at is distinct from old.created_at
    then
      raise exception 'identity fields cannot be changed';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.protect_profile_admin_fields() from public;
grant execute on function public.protect_profile_admin_fields() to authenticated;

drop trigger if exists protect_profile_admin_fields on public.profiles;
create trigger protect_profile_admin_fields
  before update on public.profiles
  for each row execute function public.protect_profile_admin_fields();

-- Capture the optional phone supplied by email signup metadata.
-- OAuth profiles still remain valid and have a NULL phone unless the user edits it.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup_phone text;
begin
  signup_phone := nullif(btrim(coalesce(new.raw_user_meta_data->>'phone', '')), '');
  insert into public.profiles (id, email, role, phone)
  values (new.id, new.email, 'user', signup_phone)
  on conflict (id) do update
    set email = excluded.email,
        phone = coalesce(profiles.phone, excluded.phone);
  return new;
end;
$$;
