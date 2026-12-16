-- ============================================================================
-- RAC Ally — Provision Profile & Student Role for a Manually Created Auth User
-- Run this in the Supabase SQL Editor AFTER running 001_initial_schema.sql
-- ============================================================================

insert into public.profiles (id, full_name, email, is_verified_faculty)
select
  u.id,
  coalesce(nullif(u.raw_user_meta_data->>'full_name', ''), split_part(u.email, '@', 1)),
  u.email,
  false
from auth.users u
where lower(u.email) = lower('nahifa.zaa@gmail.com')
on conflict (id) do update
  set email = excluded.email;

insert into public.user_roles (user_id, role)
select u.id, 'student'
from auth.users u
where lower(u.email) = lower('nahifa.zaa@gmail.com')
on conflict (user_id, role) do nothing;

insert into public.user_preferences (user_id)
select u.id
from auth.users u
where lower(u.email) = lower('nahifa.zaa@gmail.com')
on conflict (user_id) do nothing;
