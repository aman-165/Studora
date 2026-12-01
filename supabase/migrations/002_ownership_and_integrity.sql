-- ============================================================================
-- 002_ownership_and_integrity.sql
-- Non-destructive, backward-compatible integrity and security hardening:
--   1. Adds updated_at columns + automatic BEFORE UPDATE triggers
--   2. Enforces cross-user ownership & subject/topic relationship integrity
--   3. Keeps study_sessions.completed synchronized with study_sessions.status
--   4. Adds NOT VALID range/positivity CHECK constraints for future writes
-- ============================================================================

-- 1. Add missing columns safely on pre-existing schemas
alter table public.profiles
  add column if not exists weekly_study_goal_hours numeric(5, 2) not null default 18,
  add column if not exists pomodoro_focus_minutes integer not null default 25,
  add column if not exists pomodoro_short_break_minutes integer not null default 5,
  add column if not exists pomodoro_long_break_minutes integer not null default 15;

alter table public.subjects
  add column if not exists subject_code text default '',
  add column if not exists semester text default '',
  add column if not exists total_units integer not null default 0,
  add column if not exists difficulty text not null default 'Medium',
  add column if not exists confidence_level integer not null default 3,
  add column if not exists target_grade text default '',
  add column if not exists notes text default '',
  add column if not exists exam_date date;

alter table public.units
  add column if not exists unit_number integer not null default 1;

alter table public.topics
  add column if not exists difficulty text not null default 'Medium',
  add column if not exists notes text default '',
  add column if not exists estimated_duration integer not null default 30,
  add column if not exists completed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table public.exams
  add column if not exists exam_time time,
  add column if not exists exam_type text not null default 'Final',
  add column if not exists notes text default '',
  add column if not exists updated_at timestamptz not null default now();

alter table public.tasks
  add column if not exists topic_id uuid references public.topics (id) on delete set null,
  add column if not exists task_type text not null default 'Study Topic',
  add column if not exists estimated_duration integer not null default 30,
  add column if not exists completed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table public.study_sessions
  add column if not exists topic_id uuid references public.topics (id) on delete set null,
  add column if not exists priority text not null default 'Medium',
  add column if not exists session_type text not null default 'Study',
  add column if not exists notes text default '',
  add column if not exists completed boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

alter table public.study_goals
  add column if not exists target_value numeric(6, 2) not null default 18,
  add column if not exists updated_at timestamptz not null default now();

-- 2. Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_set_updated_at on public.profiles;
create trigger trg_profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_subjects_set_updated_at on public.subjects;
create trigger trg_subjects_set_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_topics_set_updated_at on public.topics;
create trigger trg_topics_set_updated_at
  before update on public.topics
  for each row execute function public.set_updated_at();

drop trigger if exists trg_exams_set_updated_at on public.exams;
create trigger trg_exams_set_updated_at
  before update on public.exams
  for each row execute function public.set_updated_at();

drop trigger if exists trg_tasks_set_updated_at on public.tasks;
create trigger trg_tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

drop trigger if exists trg_study_sessions_set_updated_at on public.study_sessions;
create trigger trg_study_sessions_set_updated_at
  before update on public.study_sessions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_study_goals_set_updated_at on public.study_goals;
create trigger trg_study_goals_set_updated_at
  before update on public.study_goals
  for each row execute function public.set_updated_at();

-- 3. Cross-user & relationship ownership validation triggers

-- 3a. Exams: subject_id must belong to new.user_id
create or replace function public.validate_exam_ownership()
returns trigger
language plpgsql
security invoker set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.subjects s
    where s.id = new.subject_id
      and s.user_id = new.user_id
  ) then
    raise exception 'Referenced subject does not belong to the exam owner.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_exams_validate_ownership on public.exams;
create trigger trg_exams_validate_ownership
  before insert or update on public.exams
  for each row execute function public.validate_exam_ownership();

-- 3b. Tasks: subject_id and topic_id (if provided) must belong to new.user_id
--     and topic_id must belong to subject_id when both are provided.
create or replace function public.validate_task_ownership()
returns trigger
language plpgsql
security invoker set search_path = public
as $$
begin
  if new.subject_id is not null and not exists (
    select 1
    from public.subjects s
    where s.id = new.subject_id
      and s.user_id = new.user_id
  ) then
    raise exception 'Referenced subject does not belong to the task owner.'
      using errcode = '42501';
  end if;

  if new.topic_id is not null and not exists (
    select 1
    from public.topics t
    join public.units u on u.id = t.unit_id
    join public.subjects s on s.id = u.subject_id
    where t.id = new.topic_id
      and s.user_id = new.user_id
      and (new.subject_id is null or s.id = new.subject_id)
  ) then
    raise exception 'Referenced topic does not belong to the task owner or selected subject.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_tasks_validate_ownership on public.tasks;
create trigger trg_tasks_validate_ownership
  before insert or update on public.tasks
  for each row execute function public.validate_task_ownership();

-- 3c. Study Sessions: subject_id/topic_id ownership + completed/status sync
create or replace function public.validate_study_session_integrity()
returns trigger
language plpgsql
security invoker set search_path = public
as $$
begin
  if new.subject_id is not null and not exists (
    select 1
    from public.subjects s
    where s.id = new.subject_id
      and s.user_id = new.user_id
  ) then
    raise exception 'Referenced subject does not belong to the session owner.'
      using errcode = '42501';
  end if;

  if new.topic_id is not null and not exists (
    select 1
    from public.topics t
    join public.units u on u.id = t.unit_id
    join public.subjects s on s.id = u.subject_id
    where t.id = new.topic_id
      and s.user_id = new.user_id
      and (new.subject_id is null or s.id = new.subject_id)
  ) then
    raise exception 'Referenced topic does not belong to the session owner or selected subject.'
      using errcode = '42501';
  end if;

  -- Keep status and completed boolean consistent
  if tg_op = 'INSERT' and new.completed = true and new.status = 'Planned' then
    new.status := 'Completed';
  else
    new.completed := (new.status = 'Completed');
  end if;

  return new;
end;
$$;

drop trigger if exists trg_study_sessions_validate_integrity on public.study_sessions;
create trigger trg_study_sessions_validate_integrity
  before insert or update on public.study_sessions
  for each row execute function public.validate_study_session_integrity();

-- 4. Backward-compatible NOT VALID check constraints (enforced on new/updated rows)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_profiles_weekly_goal_bounds'
  ) then
    alter table public.profiles
      add constraint chk_profiles_weekly_goal_bounds
      check (weekly_study_goal_hours > 0 and weekly_study_goal_hours <= 168) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_profiles_pomodoro_bounds'
  ) then
    alter table public.profiles
      add constraint chk_profiles_pomodoro_bounds
      check (
        pomodoro_focus_minutes between 1 and 180
        and pomodoro_short_break_minutes between 1 and 60
        and pomodoro_long_break_minutes between 1 and 90
      ) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_subjects_total_units_nonneg'
  ) then
    alter table public.subjects
      add constraint chk_subjects_total_units_nonneg
      check (total_units >= 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_units_number_positive'
  ) then
    alter table public.units
      add constraint chk_units_number_positive
      check (unit_number >= 1) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_topics_duration_positive'
  ) then
    alter table public.topics
      add constraint chk_topics_duration_positive
      check (estimated_duration > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_tasks_duration_positive'
  ) then
    alter table public.tasks
      add constraint chk_tasks_duration_positive
      check (estimated_duration > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_study_sessions_duration_positive'
  ) then
    alter table public.study_sessions
      add constraint chk_study_sessions_duration_positive
      check (duration > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_study_goals_target_positive'
  ) then
    alter table public.study_goals
      add constraint chk_study_goals_target_positive
      check (target_value > 0) not valid;
  end if;
end $$;
