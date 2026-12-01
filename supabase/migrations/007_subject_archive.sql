-- ============================================================================
-- 007_subject_archive.sql
-- Additive archive support for completed semesters/subjects without deleting history.
-- Prerequisite: Run 001_initial_schema.sql first.
-- ============================================================================

do $$
begin
  if to_regclass('public.subjects') is null then
    raise exception 'Base table public.subjects does not exist yet. Run 001_initial_schema.sql first.';
  end if;
end $$;

alter table public.subjects
  add column if not exists is_archived boolean not null default false;

alter table public.subjects
  add column if not exists archived_at timestamptz;

create index if not exists idx_subjects_user_archived
  on public.subjects (user_id, is_archived);
