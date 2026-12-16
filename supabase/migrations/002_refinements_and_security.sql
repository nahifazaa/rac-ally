-- ============================================================================
-- RAC Ally — Incremental Migration 002: Refinements & Security Hardening
-- Safe to run on top of 001_initial_schema.sql without resetting the database.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Grievances Schema Refinements (Categories, Location, Assigned Office)
-- ----------------------------------------------------------------------------

alter table public.grievances
  add column if not exists location text not null default '',
  add column if not exists assigned_office text not null default 'College Administrative Office',
  add column if not exists assigned_to uuid references public.profiles(id) on delete set null;

alter table public.grievances
  drop constraint if exists grievances_category_check;

alter table public.grievances
  add constraint grievances_category_check check (
    category in (
      'Academic Support',
      'Campus Facilities',
      'Hygiene & Sanitation',
      'Library & Resources',
      'Accessibility',
      'Student Welfare',
      'Suggestions & Feedback',
      'Other',
      -- Legacy categories preserved safely for any existing records
      'Drinking water',
      'Hygiene',
      'Washrooms',
      'Classroom facilities',
      'Campus accessibility',
      'Infrastructure',
      'Academic resources',
      'General suggestions'
    )
  );

create or replace function public.default_grievance_office(p_category text)
returns text
language sql
immutable
as $$
  select case p_category
    when 'Academic Support' then 'Academic Affairs & Department Coordination'
    when 'Academic resources' then 'Academic Affairs & Department Coordination'
    when 'Library & Resources' then 'Academic Library & Vault Desk'
    when 'Campus Facilities' then 'Campus Facilities & Maintenance Office'
    when 'Infrastructure' then 'Campus Facilities & Maintenance Office'
    when 'Classroom facilities' then 'Campus Facilities & Maintenance Office'
    when 'Hygiene & Sanitation' then 'Campus Hygiene & Sanitation Desk'
    when 'Hygiene' then 'Campus Hygiene & Sanitation Desk'
    when 'Washrooms' then 'Campus Hygiene & Sanitation Desk'
    when 'Drinking water' then 'Campus Facilities & Maintenance Office'
    when 'Accessibility' then 'Campus Accessibility & Inclusion Cell'
    when 'Campus accessibility' then 'Campus Accessibility & Inclusion Cell'
    when 'Student Welfare' then 'Student Welfare Office'
    else 'College Administrative Office'
  end;
$$;

create or replace function public.enforce_grievance_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  new.status := 'submitted';
  new.is_demonstration := false;
  new.assigned_to := null;
  new.assigned_office := coalesce(
    nullif(trim(new.assigned_office), ''),
    public.default_grievance_office(new.category)
  );

  if new.is_anonymous = true then
    new.submitted_by := null;
  else
    new.submitted_by := auth.uid();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_grievances_insert on public.grievances;
create trigger trg_grievances_insert
  before insert on public.grievances
  for each row execute function public.enforce_grievance_defaults();

create or replace function public.enforce_grievance_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    raise exception 'Administrator authorization required to update concerns';
  end if;

  -- Preserve immutable submission fields
  new.id := old.id;
  new.category := old.category;
  new.subject := old.subject;
  new.description := old.description;
  new.location := old.location;
  new.is_anonymous := old.is_anonymous;
  new.submitted_by := old.submitted_by;
  new.tracking_token_hash := old.tracking_token_hash;
  new.created_at := old.created_at;

  -- Enforce permitted workflow status transitions (never regress to submitted)
  if new.status <> old.status then
    if old.status = 'submitted' and new.status not in ('acknowledged', 'under_review', 'resolved') then
      raise exception 'Invalid grievance status transition from % to %', old.status, new.status;
    elsif old.status = 'acknowledged' and new.status not in ('under_review', 'resolved') then
      raise exception 'Invalid grievance status transition from % to %', old.status, new.status;
    elsif old.status = 'under_review' and new.status not in ('resolved') then
      raise exception 'Invalid grievance status transition from % to %', old.status, new.status;
    elsif old.status = 'resolved' then
      raise exception 'Resolved concerns cannot transition to %', new.status;
    end if;
  end if;

  new.assigned_office := coalesce(nullif(trim(new.assigned_office), ''), old.assigned_office);
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_grievances_update on public.grievances;
create trigger trg_grievances_update
  before update on public.grievances
  for each row execute function public.enforce_grievance_update();

create or replace function public.record_initial_grievance_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.grievance_updates (grievance_id, status, note, updated_by)
  values (
    new.id,
    'submitted',
    'Concern submitted and routed to ' || new.assigned_office || '.',
    null
  );
  return new;
end;
$$;

drop trigger if exists trg_grievances_after_insert on public.grievances;
create trigger trg_grievances_after_insert
  after insert on public.grievances
  for each row execute function public.record_initial_grievance_update();

-- ----------------------------------------------------------------------------
-- 2. Restrict Profile Email Exposure & Add Safe Campus Attribution Directory RPC
-- ----------------------------------------------------------------------------

drop policy if exists "profiles_read_authenticated" on public.profiles;
drop policy if exists "profiles_read_own_or_admin" on public.profiles;
create policy "profiles_read_own_or_admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(), 'admin'));

-- Exposes ONLY non-sensitive campus display attribution (never email or academic_year)
create or replace function public.get_campus_attributions()
returns table (
  id uuid,
  full_name text,
  department_id uuid,
  faculty_designation text,
  is_verified_faculty boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.full_name,
    p.department_id,
    p.faculty_designation,
    p.is_verified_faculty
  from public.profiles p
  where auth.uid() is not null;
$$;

-- ----------------------------------------------------------------------------
-- 3. Prevent Administrators From Granting/Revoking Admin or Welfare Roles
-- ----------------------------------------------------------------------------

drop policy if exists "user_roles_admin_manage" on public.user_roles;
drop policy if exists "user_roles_admin_insert" on public.user_roles;
drop policy if exists "user_roles_admin_update" on public.user_roles;
drop policy if exists "user_roles_admin_delete" on public.user_roles;

-- Admins may manage ONLY student and faculty roles via client APIs;
-- admin and welfare_officer roles must be provisioned directly in SQL / service_role.
create policy "user_roles_admin_insert" on public.user_roles
  for insert to authenticated
  with check (
    public.has_role(auth.uid(), 'admin')
    and role in ('student', 'faculty')
  );

create policy "user_roles_admin_update" on public.user_roles
  for update to authenticated
  using (
    public.has_role(auth.uid(), 'admin')
    and role in ('student', 'faculty')
  )
  with check (
    public.has_role(auth.uid(), 'admin')
    and role in ('student', 'faculty')
  );

create policy "user_roles_admin_delete" on public.user_roles
  for delete to authenticated
  using (
    public.has_role(auth.uid(), 'admin')
    and role in ('student', 'faculty')
  );

create or replace function public.prevent_privileged_role_tampering()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'DELETE' then
      if old.role in ('admin', 'welfare_officer') then
        raise exception 'Privileged roles cannot be modified from client sessions';
      end if;
      return old;
    end if;

    if new.role in ('admin', 'welfare_officer')
       or (tg_op = 'UPDATE' and old.role in ('admin', 'welfare_officer')) then
      raise exception 'Privileged roles cannot be granted or altered from client sessions';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_user_roles_guard on public.user_roles;
create trigger trg_user_roles_guard
  before insert or update or delete on public.user_roles
  for each row execute function public.prevent_privileged_role_tampering();

-- ----------------------------------------------------------------------------
-- 4. Safe Campus Demonstration-Only Enforcement & Workflow Guards
-- ----------------------------------------------------------------------------

update public.safety_reports
set is_demonstration = true
where is_demonstration = false;

alter table public.safety_reports
  drop constraint if exists chk_safety_demo_only;

alter table public.safety_reports
  add constraint chk_safety_demo_only check (is_demonstration = true);

create or replace function public.enforce_safety_report_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  new.is_demonstration := true;
  new.status := 'submitted';

  if new.is_anonymous = true then
    new.submitted_by := null;
  else
    new.submitted_by := auth.uid();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_safety_reports_insert on public.safety_reports;
create trigger trg_safety_reports_insert
  before insert on public.safety_reports
  for each row execute function public.enforce_safety_report_defaults();

create or replace function public.enforce_safety_report_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'welfare_officer') then
    raise exception 'Designated welfare officer authorization required';
  end if;

  new.id := old.id;
  new.incident_type := old.incident_type;
  new.summary := old.summary;
  new.location := old.location;
  new.incident_date := old.incident_date;
  new.is_anonymous := old.is_anonymous;
  new.submitted_by := old.submitted_by;
  new.tracking_token_hash := old.tracking_token_hash;
  new.is_demonstration := true;
  new.created_at := old.created_at;
  -- Enforce permitted status progression on demonstration safety reports
  if new.status <> old.status then
    if old.status = 'submitted' and new.status not in ('acknowledged', 'under_review', 'resolved') then
      raise exception 'Invalid safety report status transition from % to %', old.status, new.status;
    elsif old.status = 'acknowledged' and new.status not in ('under_review', 'resolved') then
      raise exception 'Invalid safety report status transition from % to %', old.status, new.status;
    elsif old.status = 'under_review' and new.status not in ('resolved') then
      raise exception 'Invalid safety report status transition from % to %', old.status, new.status;
    elsif old.status = 'resolved' then
      raise exception 'Resolved reports cannot transition to %', new.status;
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_safety_reports_update on public.safety_reports;
create trigger trg_safety_reports_update
  before update on public.safety_reports
  for each row execute function public.enforce_safety_report_update();

create or replace function public.record_initial_safety_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.safety_report_updates (report_id, status, note, updated_by)
  values (
    new.id,
    'submitted',
    'Demonstration intake recorded under Designated Welfare Officer custody.',
    null
  );
  return new;
end;
$$;

drop trigger if exists trg_safety_reports_after_insert on public.safety_reports;
create trigger trg_safety_reports_after_insert
  after insert on public.safety_reports
  for each row execute function public.record_initial_safety_update();

-- ----------------------------------------------------------------------------
-- 5. Vault, Book Bank, Lost & Found Status Transition Integrity
-- ----------------------------------------------------------------------------

create or replace function public.enforce_academic_resource_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    raise exception 'Administrator authorization required to moderate resources';
  end if;

  new.uploaded_by := old.uploaded_by;
  new.contributor_role_snapshot := old.contributor_role_snapshot;
  new.storage_path := old.storage_path;
  new.file_name := old.file_name;
  new.file_size_bytes := old.file_size_bytes;
  new.mime_type := old.mime_type;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_academic_resources_update on public.academic_resources;
create trigger trg_academic_resources_update
  before update on public.academic_resources
  for each row execute function public.enforce_academic_resource_update();

-- Update reserve_book_atomic to mark internal session context during reservation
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

  perform set_config('app.internal_book_reserve', '1', true);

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

create or replace function public.enforce_book_donation_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_internal text := coalesce(current_setting('app.internal_book_reserve', true), '');
begin
  if v_internal <> '1' and auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    raise exception 'Administrator authorization required to update Book Bank items';
  end if;

  new.donated_by := old.donated_by;

  if new.status <> old.status then
    if old.status = 'pending_approval' and new.status not in ('available', 'removed') then
      raise exception 'Invalid Book Bank status transition from % to %', old.status, new.status;
    elsif old.status = 'available' and new.status not in ('reserved', 'removed') then
      raise exception 'Invalid Book Bank status transition from % to %', old.status, new.status;
    elsif old.status = 'reserved' and new.status not in ('collected', 'available', 'removed') then
      raise exception 'Invalid Book Bank status transition from % to %', old.status, new.status;
    elsif old.status = 'collected' and new.status not in ('removed') then
      raise exception 'Invalid Book Bank status transition from % to %', old.status, new.status;
    elsif old.status = 'removed' then
      raise exception 'Removed Book Bank items cannot be restored directly';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_book_donations_update on public.book_donations;
create trigger trg_book_donations_update
  before update on public.book_donations
  for each row execute function public.enforce_book_donation_update();

create or replace function public.enforce_lost_found_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  new.reported_by := auth.uid();
  new.status := 'open';
  return new;
end;
$$;

drop trigger if exists trg_lost_found_insert on public.lost_found_items;
create trigger trg_lost_found_insert
  before insert on public.lost_found_items
  for each row execute function public.enforce_lost_found_defaults();

create or replace function public.enforce_lost_found_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_internal text := coalesce(current_setting('app.internal_claim_transition', true), '');
begin
  if v_internal <> '1' and auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    raise exception 'Administrator authorization required to update Lost & Found items';
  end if;

  new.reported_by := old.reported_by;

  if new.status <> old.status then
    if old.status = 'open' and new.status not in ('claim_pending', 'resolved', 'removed') then
      raise exception 'Invalid Lost & Found status transition from % to %', old.status, new.status;
    elsif old.status = 'claim_pending' and new.status not in ('open', 'resolved', 'removed') then
      raise exception 'Invalid Lost & Found status transition from % to %', old.status, new.status;
    elsif old.status = 'resolved' and new.status not in ('removed') then
      raise exception 'Invalid Lost & Found status transition from % to %', old.status, new.status;
    elsif old.status = 'removed' then
      raise exception 'Removed items cannot transition to %', new.status;
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_lost_found_update on public.lost_found_items;
create trigger trg_lost_found_update
  before update on public.lost_found_items
  for each row execute function public.enforce_lost_found_update();

create or replace function public.enforce_item_claim_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.lost_found_items%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_item
  from public.lost_found_items
  where id = new.item_id;

  if not found then
    raise exception 'Referenced Lost & Found item not found';
  end if;

  if v_item.status in ('resolved', 'removed') then
    raise exception 'This item is already resolved or removed';
  end if;

  if v_item.reported_by = auth.uid() then
    raise exception 'You cannot submit an ownership claim on your own report';
  end if;

  new.claimant_id := auth.uid();
  new.status := 'pending';
  new.verified_by := null;
  return new;
end;
$$;

drop trigger if exists trg_item_claims_insert on public.item_claims;
create trigger trg_item_claims_insert
  before insert on public.item_claims
  for each row execute function public.enforce_item_claim_defaults();

create or replace function public.sync_lost_found_after_claim_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('app.internal_claim_transition', '1', true);
  update public.lost_found_items
  set status = 'claim_pending', updated_at = now()
  where id = new.item_id
    and status = 'open';
  return new;
end;
$$;

drop trigger if exists trg_item_claims_after_insert on public.item_claims;
create trigger trg_item_claims_after_insert
  after insert on public.item_claims
  for each row execute function public.sync_lost_found_after_claim_insert();

create or replace function public.enforce_item_claim_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    raise exception 'Administrator authorization required to verify ownership claims';
  end if;

  if old.status <> 'pending' and new.status <> old.status then
    raise exception 'Processed ownership claims cannot change status';
  end if;

  new.claimant_id := old.claimant_id;
  new.item_id := old.item_id;
  new.proof_description := old.proof_description;
  new.verified_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_item_claims_update on public.item_claims;
create trigger trg_item_claims_update
  before update on public.item_claims
  for each row execute function public.enforce_item_claim_update();

create or replace function public.sync_lost_found_after_claim_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'verified' and old.status <> 'verified' then
    perform set_config('app.internal_claim_transition', '1', true);
    update public.lost_found_items
    set status = 'resolved', updated_at = now()
    where id = new.item_id
      and status in ('open', 'claim_pending');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_item_claims_after_update on public.item_claims;
create trigger trg_item_claims_after_update
  after update on public.item_claims
  for each row execute function public.sync_lost_found_after_claim_update();

-- ----------------------------------------------------------------------------
-- 6. Tighten Community Image Storage Access (Protect Unapproved/Removed Photos)
-- ----------------------------------------------------------------------------

drop policy if exists "commons_images_authenticated_read" on storage.objects;
create policy "commons_images_authenticated_read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'commons-images'
    and (
      public.has_role(auth.uid(), 'admin')
      or (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.book_donations bd
        where bd.photo_path = name
          and bd.status in ('available', 'reserved', 'collected')
      )
      or exists (
        select 1 from public.lost_found_items lf
        where lf.photo_path = name
          and lf.status <> 'removed'
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 7. Harden Tracking RPCs (Auth Required, SHA-256 Format Check, Include Office)
-- ----------------------------------------------------------------------------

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
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_token_hash is null or lower(trim(p_token_hash)) !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  select * into v_row
  from public.grievances
  where tracking_token_hash = lower(trim(p_token_hash));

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
    'assigned_office', v_row.assigned_office,
    'status', v_row.status,
    'is_anonymous', v_row.is_anonymous,
    'created_at', v_row.created_at,
    'updated_at', v_row.updated_at,
    'updates', v_updates
  );
end;
$$;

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
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_token_hash is null or lower(trim(p_token_hash)) !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  select * into v_row
  from public.safety_reports
  where tracking_token_hash = lower(trim(p_token_hash));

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

-- ----------------------------------------------------------------------------
-- 8. Explicit Function Permissions (Revoke PUBLIC, Grant Authenticated Only)
-- ----------------------------------------------------------------------------

revoke all on function public.has_role(uuid, text) from public;
revoke all on function public.get_highest_contributor_role(uuid) from public;
revoke all on function public.get_campus_attributions() from public;
revoke all on function public.default_grievance_office(text) from public;
revoke all on function public.reserve_book_atomic(uuid) from public;
revoke all on function public.lookup_grievance_by_token_hash(text) from public;
revoke all on function public.lookup_safety_report_by_token_hash(text) from public;

grant execute on function
  public.has_role(uuid, text),
  public.get_highest_contributor_role(uuid),
  public.get_campus_attributions(),
  public.default_grievance_office(text),
  public.reserve_book_atomic(uuid),
  public.lookup_grievance_by_token_hash(text),
  public.lookup_safety_report_by_token_hash(text)
  to authenticated, service_role;

-- Bind audit log actor_id strictly to the signed-in staff user
drop policy if exists "audit_logs_admin_insert" on public.audit_logs;
create policy "audit_logs_admin_insert" on public.audit_logs for insert to authenticated
  with check (
    (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'welfare_officer'))
    and actor_id = auth.uid()
  );
