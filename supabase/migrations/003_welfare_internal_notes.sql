-- ============================================================================
-- RAC Ally — Incremental Migration 003: Welfare Officer Private Internal Notes
-- Safe to run on top of 001_initial_schema.sql and 002_refinements_and_security.sql.
-- Does not regenerate initial schema or modify any existing records.
-- Strictly isolates internal Welfare Officer notes from students, faculty,
-- general administrators, and student tracking-token RPC lookups
-- (lookup_safety_report_by_token_hash reads only safety_report_updates).
-- ============================================================================

create table if not exists public.safety_report_internal_notes (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.safety_reports(id) on delete cascade,
  note text not null check (char_length(trim(note)) >= 1),
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_safety_internal_notes_report
  on public.safety_report_internal_notes (report_id, created_at asc);

-- Server-side trigger enforcing Welfare Officer authorization and immutable authorship
create or replace function public.enforce_safety_internal_note_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    if not public.has_role(auth.uid(), 'welfare_officer') then
      raise exception 'Designated welfare officer authorization required';
    end if;

    if tg_op = 'INSERT' then
      new.author_id := auth.uid();
    elsif tg_op = 'UPDATE' then
      new.id := old.id;
      new.report_id := old.report_id;
      new.author_id := old.author_id;
      new.created_at := old.created_at;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_safety_internal_notes_guard on public.safety_report_internal_notes;
create trigger trg_safety_internal_notes_guard
  before insert or update on public.safety_report_internal_notes
  for each row execute function public.enforce_safety_internal_note_defaults();

alter table public.safety_report_internal_notes enable row level security;

drop policy if exists "safety_internal_notes_welfare_only" on public.safety_report_internal_notes;
create policy "safety_internal_notes_welfare_only"
  on public.safety_report_internal_notes
  for all to authenticated
  using (public.has_role(auth.uid(), 'welfare_officer'))
  with check (
    public.has_role(auth.uid(), 'welfare_officer')
    and author_id = auth.uid()
  );

revoke all on public.safety_report_internal_notes from public, anon;
grant select, insert, update, delete on public.safety_report_internal_notes to authenticated;
grant all on public.safety_report_internal_notes to service_role;
