-- ============================================================================
-- RAC Ally — Initial Institutional Database Schema, RLS, Storage & RPCs
-- Migration: supabase/migrations/001_initial_schema.sql
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Core Institutional Structure & Profiles
-- ----------------------------------------------------------------------------

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null unique,
  subjects jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  department_id uuid references public.departments(id) on delete set null,
  academic_year text,
  faculty_designation text,
  avatar_url text,
  is_verified_faculty boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('student', 'faculty', 'admin', 'welfare_officer')),
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  notify_resource_updates boolean not null default true,
  notify_book_reservations boolean not null default true,
  notify_claim_updates boolean not null default true,
  reduced_motion boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Trusted Role Helpers & Anti-Privilege-Escalation Triggers
-- ----------------------------------------------------------------------------

create or replace function public.has_role(p_user_id uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = p_user_id
      and ur.role = p_role
  );
$$;

create or replace function public.get_highest_contributor_role(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (select 1 from public.user_roles where user_id = p_user_id and role = 'admin') then 'admin'
    when exists (select 1 from public.user_roles where user_id = p_user_id and role = 'faculty')
         and exists (select 1 from public.profiles where id = p_user_id and is_verified_faculty = true) then 'faculty'
    when exists (select 1 from public.user_roles where user_id = p_user_id and role = 'welfare_officer') then 'welfare_officer'
    else 'student'
  end;
$$;

create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    new.is_verified_faculty := old.is_verified_faculty;
    new.email := old.email;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- ----------------------------------------------------------------------------
-- 3. Vault — Digital Academic Library
-- ----------------------------------------------------------------------------

create table if not exists public.academic_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 3),
  description text not null default '',
  department_id uuid not null references public.departments(id) on delete restrict,
  academic_year text not null,
  semester text not null,
  subject text not null,
  resource_type text not null check (
    resource_type in (
      'Question Paper',
      'Lecture Notes',
      'Reference Material',
      'Practical Manual',
      'Presentation',
      'Model Question Paper',
      'Revision Material',
      'Authorized Document'
    )
  ),
  storage_path text not null,
  file_name text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0 and file_size_bytes <= 15728640),
  mime_type text not null check (mime_type = 'application/pdf'),
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  contributor_role_snapshot text not null default 'student'
    check (contributor_role_snapshot in ('student', 'faculty', 'admin', 'welfare_officer')),
  status text not null default 'pending_approval'
    check (status in ('pending_approval', 'approved', 'rejected', 'removed')),
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_academic_resources_browse
  on public.academic_resources (status, department_id, academic_year, semester, resource_type);
create index if not exists idx_academic_resources_uploader
  on public.academic_resources (uploaded_by, created_at desc);

-- Enforce trusted role snapshot and approval workflow server-side
create or replace function public.enforce_academic_resource_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  new.uploaded_by := auth.uid();
  v_role := public.get_highest_contributor_role(auth.uid());
  new.contributor_role_snapshot := v_role;
  if v_role in ('faculty', 'admin') then
    new.status := 'approved';
    new.approved_by := auth.uid();
  else
    new.status := 'pending_approval';
    new.approved_by := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_academic_resources_insert on public.academic_resources;
create trigger trg_academic_resources_insert
  before insert on public.academic_resources
  for each row execute function public.enforce_academic_resource_defaults();

-- ----------------------------------------------------------------------------
-- 4. Commons — Free Book Bank & Lost & Found
-- ----------------------------------------------------------------------------

create table if not exists public.book_donations (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 2),
  author text not null default '',
  item_type text not null default 'Textbook' check (item_type in ('Textbook', 'Calculator', 'Lab Essential', 'Reference Guide')),
  department_id uuid not null references public.departments(id) on delete restrict,
  semester text not null,
  condition text not null check (condition in ('Like New', 'Good', 'Fair', 'Usable')),
  description text not null,
  photo_path text,
  donated_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending_approval'
    check (status in ('pending_approval', 'available', 'reserved', 'collected', 'removed')),
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_book_donations_status on public.book_donations (status, department_id, created_at desc);

create or replace function public.enforce_book_donation_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.donated_by := auth.uid();
  new.status := 'pending_approval';
  new.approved_by := null;
  return new;
end;
$$;

drop trigger if exists trg_book_donations_insert on public.book_donations;
create trigger trg_book_donations_insert
  before insert on public.book_donations
  for each row execute function public.enforce_book_donation_defaults();

create table if not exists public.book_reservations (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid not null unique references public.book_donations(id) on delete cascade,
  reserved_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'collected', 'cancelled')),
  collection_code text not null,
  reserved_at timestamptz not null default now(),
  collected_at timestamptz
);

create index if not exists idx_book_reservations_user on public.book_reservations (reserved_by, reserved_at desc);

-- Atomic reservation RPC preventing duplicate or self-reservations
create or replace function public.reserve_book_atomic(p_donation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_donation public.book_donations%rowtype;
  v_code text;
  v_reservation_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_donation
  from public.book_donations
  where id = p_donation_id
  for update;

  if not found then
    raise exception 'Donation not found';
  end if;

  if v_donation.status <> 'available' then
    raise exception 'This item is no longer available for reservation';
  end if;

  if v_donation.donated_by = v_user_id then
    raise exception 'You cannot reserve your own contribution';
  end if;

  v_code := 'RAC-BK-' || upper(substring(encode(gen_random_bytes(3), 'hex') from 1 for 6));

  insert into public.book_reservations (donation_id, reserved_by, status, collection_code)
  values (p_donation_id, v_user_id, 'active', v_code)
  returning id into v_reservation_id;

  update public.book_donations
  set status = 'reserved', updated_at = now()
  where id = p_donation_id;

  return jsonb_build_object(
    'reservation_id', v_reservation_id,
    'donation_id', p_donation_id,
    'collection_code', v_code,
    'status', 'active'
  );
end;
$$;

create table if not exists public.lost_found_items (
  id uuid primary key default gen_random_uuid(),
  item_name text not null check (char_length(trim(item_name)) >= 2),
  report_type text not null check (report_type in ('lost', 'found')),
  category text not null check (category in ('ID & Cards', 'Electronics', 'Books & Notes', 'Keys & Accessories', 'Bags & Bottles', 'Other')),
  description text not null,
  campus_location text not null,
  event_date date not null,
  photo_path text,
  reported_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'claim_pending', 'resolved', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lost_found_status on public.lost_found_items (status, report_type, created_at desc);

create table if not exists public.item_claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.lost_found_items(id) on delete cascade,
  claimant_id uuid not null references public.profiles(id) on delete cascade,
  proof_description text not null check (char_length(trim(proof_description)) >= 10),
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (item_id, claimant_id)
);

-- ----------------------------------------------------------------------------
-- 5. Support — Student Voice, Safe Campus (Restricted), Contacts
-- ----------------------------------------------------------------------------

create table if not exists public.grievances (
  id uuid primary key default gen_random_uuid(),
  category text not null check (
    category in (
      'Drinking water',
      'Hygiene',
      'Washrooms',
      'Classroom facilities',
      'Campus accessibility',
      'Infrastructure',
      'Academic resources',
      'General suggestions'
    )
  ),
  subject text not null check (char_length(trim(subject)) >= 4),
  description text not null check (char_length(trim(description)) >= 10),
  is_anonymous boolean not null default false,
  submitted_by uuid references public.profiles(id) on delete set null,
  tracking_token_hash text not null unique,
  status text not null default 'submitted'
    check (status in ('submitted', 'acknowledged', 'under_review', 'resolved')),
  is_demonstration boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Anonymous submissions must never attach an account ID
  constraint chk_anonymous_grievance_no_uid check (
    (is_anonymous = true and submitted_by is null) or
    (is_anonymous = false)
  )
);

create table if not exists public.grievance_updates (
  id uuid primary key default gen_random_uuid(),
  grievance_id uuid not null references public.grievances(id) on delete cascade,
  status text not null check (status in ('submitted', 'acknowledged', 'under_review', 'resolved')),
  note text not null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Narrowly scoped RPC for token-based private tracking
create or replace function public.lookup_grievance_by_token_hash(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.grievances%rowtype;
  v_updates jsonb;
begin
  select * into v_row
  from public.grievances
  where tracking_token_hash = p_token_hash;

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', gu.id,
      'status', gu.status,
      'note', gu.note,
      'created_at', gu.created_at
    ) order by gu.created_at asc
  ), '[]'::jsonb)
  into v_updates
  from public.grievance_updates gu
  where gu.grievance_id = v_row.id;

  return jsonb_build_object(
    'id', v_row.id,
    'category', v_row.category,
    'subject', v_row.subject,
    'status', v_row.status,
    'is_anonymous', v_row.is_anonymous,
    'created_at', v_row.created_at,
    'updated_at', v_row.updated_at,
    'updates', v_updates
  );
end;
$$;

-- Safe Campus (Strictly isolated to designated welfare_officer role)
create table if not exists public.safety_reports (
  id uuid primary key default gen_random_uuid(),
  incident_type text not null check (incident_type in ('Ragging', 'Bullying', 'Harassment', 'Discrimination', 'Other')),
  summary text not null check (char_length(trim(summary)) >= 10),
  location text,
  incident_date date,
  is_anonymous boolean not null default true,
  submitted_by uuid references public.profiles(id) on delete set null,
  tracking_token_hash text not null unique,
  status text not null default 'submitted'
    check (status in ('submitted', 'acknowledged', 'under_review', 'resolved')),
  is_demonstration boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_anonymous_safety_no_uid check (
    (is_anonymous = true and submitted_by is null) or
    (is_anonymous = false)
  )
);

create table if not exists public.safety_report_updates (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.safety_reports(id) on delete cascade,
  status text not null check (status in ('submitted', 'acknowledged', 'under_review', 'resolved')),
  note text not null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create or replace function public.lookup_safety_report_by_token_hash(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.safety_reports%rowtype;
  v_updates jsonb;
begin
  select * into v_row
  from public.safety_reports
  where tracking_token_hash = p_token_hash;

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', su.id,
      'status', su.status,
      'note', su.note,
      'created_at', su.created_at
    ) order by su.created_at asc
  ), '[]'::jsonb)
  into v_updates
  from public.safety_report_updates su
  where su.report_id = v_row.id;

  return jsonb_build_object(
    'id', v_row.id,
    'incident_type', v_row.incident_type,
    'status', v_row.status,
    'is_demonstration', v_row.is_demonstration,
    'created_at', v_row.created_at,
    'updated_at', v_row.updated_at,
    'updates', v_updates
  );
end;
$$;

create table if not exists public.support_contacts (
  id uuid primary key default gen_random_uuid(),
  group_key text not null check (
    group_key in (
      'college_office',
      'anti_ragging',
      'welfare_officers',
      'counsellors',
      'department_contacts',
      'external_helplines'
    )
  ),
  title text not null,
  role_label text,
  phone text,
  email text,
  availability text,
  sort_order int not null default 0,
  is_configured boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 6. Row-Level Security (RLS) on Every Application Table
-- ----------------------------------------------------------------------------

alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.academic_resources enable row level security;
alter table public.book_donations enable row level security;
alter table public.book_reservations enable row level security;
alter table public.lost_found_items enable row level security;
alter table public.item_claims enable row level security;
alter table public.grievances enable row level security;
alter table public.grievance_updates enable row level security;
alter table public.safety_reports enable row level security;
alter table public.safety_report_updates enable row level security;
alter table public.support_contacts enable row level security;
alter table public.audit_logs enable row level security;

-- Departments: readable by campus & public directory, writable only by admins
drop policy if exists "departments_read_all" on public.departments;
create policy "departments_read_all" on public.departments for select to anon, authenticated using (true);
drop policy if exists "departments_admin_write" on public.departments;
create policy "departments_admin_write" on public.departments for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Profiles: authenticated users read minimal campus identity; users update own allowed fields; admins manage all
drop policy if exists "profiles_read_authenticated" on public.profiles;
create policy "profiles_read_authenticated" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());
drop policy if exists "profiles_admin_all" on public.profiles;
create policy "profiles_admin_all" on public.profiles for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- User Roles: read own or admin read; only admins can insert/update/delete
drop policy if exists "user_roles_read_own_or_admin" on public.user_roles;
create policy "user_roles_read_own_or_admin" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
drop policy if exists "user_roles_admin_manage" on public.user_roles;
create policy "user_roles_admin_manage" on public.user_roles for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Preferences: own user only
drop policy if exists "user_preferences_own" on public.user_preferences;
create policy "user_preferences_own" on public.user_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Academic Resources: approved visible to authenticated campus; own uploads visible to uploader; admins see & moderate all
drop policy if exists "academic_resources_select" on public.academic_resources;
create policy "academic_resources_select" on public.academic_resources for select to authenticated
  using (
    status = 'approved'
    or uploaded_by = auth.uid()
    or public.has_role(auth.uid(), 'admin')
  );
drop policy if exists "academic_resources_insert" on public.academic_resources;
create policy "academic_resources_insert" on public.academic_resources for insert to authenticated
  with check (uploaded_by = auth.uid());
drop policy if exists "academic_resources_admin_update" on public.academic_resources;
create policy "academic_resources_admin_update" on public.academic_resources for update to authenticated
  using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "academic_resources_admin_delete" on public.academic_resources;
create policy "academic_resources_admin_delete" on public.academic_resources for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Book Donations: available/reserved visible to authenticated campus; own visible to donor; admins manage all
drop policy if exists "book_donations_select" on public.book_donations;
create policy "book_donations_select" on public.book_donations for select to authenticated
  using (
    status in ('available', 'reserved', 'collected')
    or donated_by = auth.uid()
    or public.has_role(auth.uid(), 'admin')
  );
drop policy if exists "book_donations_insert" on public.book_donations;
create policy "book_donations_insert" on public.book_donations for insert to authenticated
  with check (donated_by = auth.uid());
drop policy if exists "book_donations_admin_update" on public.book_donations;
create policy "book_donations_admin_update" on public.book_donations for update to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Book Reservations: visible to reserver or admin; created via atomic RPC
drop policy if exists "book_reservations_select" on public.book_reservations;
create policy "book_reservations_select" on public.book_reservations for select to authenticated
  using (
    reserved_by = auth.uid()
    or public.has_role(auth.uid(), 'admin')
  );
drop policy if exists "book_reservations_admin_update" on public.book_reservations;
create policy "book_reservations_admin_update" on public.book_reservations for update to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Lost & Found: open/resolved visible to authenticated users; own visible; admins moderate
drop policy if exists "lost_found_select" on public.lost_found_items;
create policy "lost_found_select" on public.lost_found_items for select to authenticated
  using (status <> 'removed' or reported_by = auth.uid() or public.has_role(auth.uid(), 'admin'));
drop policy if exists "lost_found_insert" on public.lost_found_items;
create policy "lost_found_insert" on public.lost_found_items for insert to authenticated
  with check (reported_by = auth.uid());
drop policy if exists "lost_found_admin_update" on public.lost_found_items;
create policy "lost_found_admin_update" on public.lost_found_items for update to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Item Claims: claimant sees own claims; admins verify/reject
drop policy if exists "item_claims_select" on public.item_claims;
create policy "item_claims_select" on public.item_claims for select to authenticated
  using (claimant_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
drop policy if exists "item_claims_insert" on public.item_claims;
create policy "item_claims_insert" on public.item_claims for insert to authenticated
  with check (claimant_id = auth.uid());
drop policy if exists "item_claims_admin_update" on public.item_claims;
create policy "item_claims_admin_update" on public.item_claims for update to authenticated
  using (public.has_role(auth.uid(), 'admin'));

-- Grievances: submitter sees ONLY their non-anonymous submissions; admins manage grievances
drop policy if exists "grievances_select" on public.grievances;
create policy "grievances_select" on public.grievances for select to authenticated
  using (
    (is_anonymous = false and submitted_by = auth.uid())
    or public.has_role(auth.uid(), 'admin')
  );
drop policy if exists "grievances_insert" on public.grievances;
create policy "grievances_insert" on public.grievances for insert to authenticated
  with check (
    (is_anonymous = true and submitted_by is null)
    or (is_anonymous = false and submitted_by = auth.uid())
  );
drop policy if exists "grievances_admin_update" on public.grievances;
create policy "grievances_admin_update" on public.grievances for update to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "grievance_updates_select" on public.grievance_updates;
create policy "grievance_updates_select" on public.grievance_updates for select to authenticated
  using (
    public.has_role(auth.uid(), 'admin')
    or exists (
      select 1 from public.grievances g
      where g.id = grievance_id and g.is_anonymous = false and g.submitted_by = auth.uid()
    )
  );
drop policy if exists "grievance_updates_admin_insert" on public.grievance_updates;
create policy "grievance_updates_admin_insert" on public.grievance_updates for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));

-- Safe Campus: STRICTLY restricted to designated welfare_officer role (ordinary admins excluded)
drop policy if exists "safety_reports_insert" on public.safety_reports;
create policy "safety_reports_insert" on public.safety_reports for insert to authenticated
  with check (
    (is_anonymous = true and submitted_by is null)
    or (is_anonymous = false and submitted_by = auth.uid())
  );
drop policy if exists "safety_reports_welfare_only_select" on public.safety_reports;
create policy "safety_reports_welfare_only_select" on public.safety_reports for select to authenticated
  using (public.has_role(auth.uid(), 'welfare_officer'));
drop policy if exists "safety_reports_welfare_only_update" on public.safety_reports;
create policy "safety_reports_welfare_only_update" on public.safety_reports for update to authenticated
  using (public.has_role(auth.uid(), 'welfare_officer'));

drop policy if exists "safety_updates_welfare_only" on public.safety_report_updates;
create policy "safety_updates_welfare_only" on public.safety_report_updates for all to authenticated
  using (public.has_role(auth.uid(), 'welfare_officer'))
  with check (public.has_role(auth.uid(), 'welfare_officer'));

-- Support Contacts: readable by authenticated campus & public directory; editable only by admin
drop policy if exists "support_contacts_read_all" on public.support_contacts;
create policy "support_contacts_read_all" on public.support_contacts for select to anon, authenticated using (true);
drop policy if exists "support_contacts_admin_manage" on public.support_contacts;
create policy "support_contacts_admin_manage" on public.support_contacts for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- Audit Logs: admin read/insert only
drop policy if exists "audit_logs_admin_read" on public.audit_logs;
create policy "audit_logs_admin_read" on public.audit_logs for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "audit_logs_admin_insert" on public.audit_logs;
create policy "audit_logs_admin_insert" on public.audit_logs for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'welfare_officer'));

-- ----------------------------------------------------------------------------
-- 7. Private Storage Buckets & Policies
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('vault-documents', 'vault-documents', false, 15728640, array['application/pdf']),
  ('commons-images', 'commons-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "vault_docs_authenticated_read" on storage.objects;
create policy "vault_docs_authenticated_read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'vault-documents'
    and (
      public.has_role(auth.uid(), 'admin')
      or exists (
        select 1 from public.academic_resources ar
        where ar.storage_path = name
          and (ar.status = 'approved' or ar.uploaded_by = auth.uid())
      )
    )
  );

drop policy if exists "vault_docs_authenticated_upload" on storage.objects;
create policy "vault_docs_authenticated_upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'vault-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "commons_images_authenticated_read" on storage.objects;
create policy "commons_images_authenticated_read"
  on storage.objects for select to authenticated
  using (bucket_id = 'commons-images');

drop policy if exists "commons_images_authenticated_upload" on storage.objects;
create policy "commons_images_authenticated_upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'commons-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ----------------------------------------------------------------------------
-- 8. Explicit Schema, Table & RPC Grants (Required when Automatic API Grants are disabled)
-- ----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;
grant select on public.departments, public.support_contacts to anon, authenticated;
grant insert, update, delete on public.departments, public.support_contacts to authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.user_roles,
  public.user_preferences,
  public.academic_resources,
  public.book_donations,
  public.book_reservations,
  public.lost_found_items,
  public.item_claims,
  public.grievances,
  public.grievance_updates,
  public.safety_reports,
  public.safety_report_updates,
  public.audit_logs
  to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

grant execute on function
  public.has_role(uuid, text),
  public.get_highest_contributor_role(uuid),
  public.reserve_book_atomic(uuid),
  public.lookup_grievance_by_token_hash(text),
  public.lookup_safety_report_by_token_hash(text)
  to authenticated, service_role;

