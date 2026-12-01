-- ============================================================================
-- 004_spaced_revision.sql
-- Adds configurable spaced-revision tracking fields on public.topics.
-- Backward-compatible and non-destructive.
-- ============================================================================

alter table public.topics
  add column if not exists revision_stage integer not null default 0;

alter table public.topics
  add column if not exists next_revision_date date;

alter table public.topics
  add column if not exists last_revised_at timestamptz;

alter table public.topics
  add column if not exists confidence_rating integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_topics_revision_stage_nonneg'
  ) then
    alter table public.topics
      add constraint chk_topics_revision_stage_nonneg
      check (revision_stage >= 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_topics_confidence_rating_bounds'
  ) then
    alter table public.topics
      add constraint chk_topics_confidence_rating_bounds
      check (confidence_rating is null or confidence_rating between 1 and 5) not valid;
  end if;
end $$;

create index if not exists idx_topics_next_revision_date
  on public.topics (next_revision_date)
  where next_revision_date is not null;
