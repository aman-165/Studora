-- ============================================================================
-- 005_integrity_and_audit_polish.sql
-- Additive, non-destructive integrity polish:
--   Prerequisite: Run 001_initial_schema.sql through 004_spaced_revision.sql first.
--   1. Adds updated_at column + BEFORE UPDATE trigger to public.units
--   2. Adds partial composite index public.tasks(user_id, topic_id)
--   3. Safely promotes clean NOT VALID check constraints to VALID
-- ============================================================================

do $$
begin
  if to_regclass('public.units') is null or to_regclass('public.tasks') is null then
    raise exception 'Base tables (public.units / public.tasks) do not exist yet. Run 001_initial_schema.sql (and 002–004) in Supabase SQL Editor before 005.';
  end if;

  if to_regprocedure('public.set_updated_at()') is null then
    raise exception 'Helper function public.set_updated_at() does not exist yet. Run 002_ownership_and_integrity.sql before 005.';
  end if;
end $$;

-- 1. Add updated_at tracking on units
alter table public.units
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_units_set_updated_at on public.units;
create trigger trg_units_set_updated_at
  before update on public.units
  for each row execute function public.set_updated_at();

-- 2. Speed up user + topic task lookups
create index if not exists idx_tasks_user_topic_id
  on public.tasks (user_id, topic_id)
  where topic_id is not null;

-- 3. Safely validate existing NOT VALID constraints when existing rows satisfy them
do $$
declare
  rec record;
begin
  for rec in
    select conname, conrelid::regclass as tbl
    from pg_constraint
    where connamespace = 'public'::regnamespace
      and contype = 'c'
      and not convalidated
  loop
    begin
      execute format('alter table %s validate constraint %I', rec.tbl, rec.conname);
    exception
      when check_violation then
        raise notice 'Skipped validating constraint % on % due to legacy out-of-range rows.', rec.conname, rec.tbl;
    end;
  end loop;
end $$;
