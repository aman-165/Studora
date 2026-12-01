-- ============================================================================
-- EXAM TRACKER — COMPLETE IDEMPOTENT SUPABASE SETUP (001 through 011)
-- Safe to run on brand-new or existing EXAM TRACKER Supabase databases.
-- ============================================================================

-- >>> 001_initial_schema.sql <<<
-- ============================================================================
-- 001_initial_schema.sql
-- Baseline schema for EXAM TRACKER (safe and idempotent for existing DBs).
-- ============================================================================

-- 1. PROFILES TABLE
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  avatar_url text,
  university text default '',
  course text default '',
  semester text default '',
  weekly_study_goal_hours numeric(5, 2) not null default 18,
  pomodoro_focus_minutes integer not null default 25,
  pomodoro_short_break_minutes integer not null default 5,
  pomodoro_long_break_minutes integer not null default 15,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. SUBJECTS TABLE
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  subject_code text default '',
  semester text default '',
  color text not null default '#2563EB',
  total_units integer not null default 0,
  difficulty text not null default 'Medium' check (difficulty in ('Easy', 'Medium', 'Hard')),
  confidence_level integer not null default 3 check (confidence_level between 1 and 5),
  target_grade text default '',
  notes text default '',
  exam_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. UNITS TABLE
create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  title text not null,
  unit_number integer not null default 1,
  created_at timestamptz not null default now()
);

-- 4. TOPICS TABLE
create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete cascade,
  title text not null,
  status text not null default 'Not Started' check (
    status in ('Not Started', 'In Progress', 'Completed', 'Needs Revision')
  ),
  difficulty text not null default 'Medium' check (difficulty in ('Easy', 'Medium', 'Hard')),
  notes text default '',
  estimated_duration integer not null default 30,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 5. EXAMS TABLE
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  exam_name text not null,
  exam_date date not null,
  exam_time time,
  exam_type text not null default 'Final' check (
    exam_type in ('Quiz', 'Midterm', 'Final', 'Practical', 'Other')
  ),
  notes text default '',
  created_at timestamptz not null default now()
);

-- 6. TASKS TABLE
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  topic_id uuid references public.topics (id) on delete set null,
  title text not null,
  description text default '',
  task_type text not null default 'Study Topic' check (
    task_type in ('Study Topic', 'Assignment', 'Revision', 'Practice Questions', 'Mock Test')
  ),
  due_date date,
  priority text not null default 'Medium' check (
    priority in ('Critical', 'High', 'Medium', 'Low')
  ),
  status text not null default 'To Do' check (
    status in ('To Do', 'In Progress', 'Completed')
  ),
  estimated_duration integer not null default 30,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 7. STUDY SESSIONS TABLE
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  topic_id uuid references public.topics (id) on delete set null,
  session_date date not null default current_date,
  start_time time,
  duration integer not null default 25,
  priority text not null default 'Medium' check (
    priority in ('Critical', 'High', 'Medium', 'Low')
  ),
  session_type text not null default 'Study' check (
    session_type in ('Study', 'Pomodoro', 'Revision', 'Practice')
  ),
  status text not null default 'Planned' check (
    status in ('Planned', 'Completed', 'Missed', 'Rescheduled')
  ),
  notes text default '',
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- 8. STUDY GOALS TABLE
create table if not exists public.study_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_type text not null default 'Weekly Hours',
  target_value numeric(6, 2) not null default 18,
  start_date date not null default current_date,
  end_date date,
  created_at timestamptz not null default now()
);

-- Baseline indexes
create index if not exists idx_subjects_user_id on public.subjects (user_id);
create index if not exists idx_units_subject_id on public.units (subject_id);
create index if not exists idx_topics_unit_id on public.topics (unit_id);
create index if not exists idx_exams_user_date on public.exams (user_id, exam_date);
create index if not exists idx_tasks_user_status_due on public.tasks (user_id, status, due_date);
create index if not exists idx_study_sessions_user_date on public.study_sessions (user_id, session_date);
create index if not exists idx_study_goals_user_id on public.study_goals (user_id);

-- Automatic profile creation trigger
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do update
  set
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    email = coalesce(nullif(excluded.email, ''), public.profiles.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row Level Security enablement
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.units enable row level security;
alter table public.topics enable row level security;
alter table public.exams enable row level security;
alter table public.tasks enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_goals enable row level security;

-- Idempotent baseline policies
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'Users can view own profile'
  ) then
    create policy "Users can view own profile"
      on public.profiles for select
      using (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'Users can insert own profile'
  ) then
    create policy "Users can insert own profile"
      on public.profiles for insert
      with check (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'Users can update own profile'
  ) then
    create policy "Users can update own profile"
      on public.profiles for update
      using (auth.uid() = id)
      with check (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'subjects' and policyname = 'Users can manage own subjects'
  ) then
    create policy "Users can manage own subjects"
      on public.subjects for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'units' and policyname = 'Users can manage own units'
  ) then
    create policy "Users can manage own units"
      on public.units for all
      using (
        exists (
          select 1 from public.subjects s
          where s.id = units.subject_id and s.user_id = auth.uid()
        )
      )
      with check (
        exists (
          select 1 from public.subjects s
          where s.id = units.subject_id and s.user_id = auth.uid()
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'topics' and policyname = 'Users can manage own topics'
  ) then
    create policy "Users can manage own topics"
      on public.topics for all
      using (
        exists (
          select 1
          from public.units u
          join public.subjects s on s.id = u.subject_id
          where u.id = topics.unit_id and s.user_id = auth.uid()
        )
      )
      with check (
        exists (
          select 1
          from public.units u
          join public.subjects s on s.id = u.subject_id
          where u.id = topics.unit_id and s.user_id = auth.uid()
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'exams' and policyname = 'Users can manage own exams'
  ) then
    create policy "Users can manage own exams"
      on public.exams for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'tasks' and policyname = 'Users can manage own tasks'
  ) then
    create policy "Users can manage own tasks"
      on public.tasks for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'study_sessions' and policyname = 'Users can manage own study sessions'
  ) then
    create policy "Users can manage own study sessions"
      on public.study_sessions for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'study_goals' and policyname = 'Users can manage own study goals'
  ) then
    create policy "Users can manage own study goals"
      on public.study_goals for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;


-- >>> 002_ownership_and_integrity.sql <<<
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


-- >>> 003_performance_indexes.sql <<<
-- ============================================================================
-- 003_performance_indexes.sql
-- Additive foreign-key and analytics query indexes (non-destructive).
-- ============================================================================

create index if not exists idx_exams_subject_id
  on public.exams (subject_id);

create index if not exists idx_tasks_subject_id
  on public.tasks (subject_id);

create index if not exists idx_tasks_topic_id
  on public.tasks (topic_id);

create index if not exists idx_study_sessions_subject_id
  on public.study_sessions (subject_id);

create index if not exists idx_study_sessions_topic_id
  on public.study_sessions (topic_id);

create index if not exists idx_study_sessions_user_status_date
  on public.study_sessions (user_id, status, session_date);

create index if not exists idx_topics_unit_status
  on public.topics (unit_id, status);


-- >>> 004_spaced_revision.sql <<<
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


-- >>> 005_integrity_and_audit_polish.sql <<<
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
    raise exception 'Base tables (public.units / public.tasks) do not exist yet. Run 001_initial_schema.sql (and 002â€“004) in Supabase SQL Editor before 005.';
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


-- >>> 006_question_bank_and_recall.sql <<<
-- ============================================================================
-- 006_question_bank_and_recall.sql
-- Additive schema for Topic Question Bank & Active Recall Practice Tracking.
-- Prerequisite: Run 001_initial_schema.sql through 005_integrity_and_audit_polish.sql.
-- Safe and non-destructive: preserves all existing data.
-- ============================================================================

do $$
begin
  if to_regclass('public.topics') is null or to_regclass('public.subjects') is null then
    raise exception 'Base tables (public.subjects / public.topics) do not exist yet. Run earlier migrations first.';
  end if;
end $$;

-- 1. Optional recall accuracy field on topics (for active recall mastery blending)
alter table public.topics
  add column if not exists recall_accuracy integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_topics_recall_accuracy_bounds'
  ) then
    alter table public.topics
      add constraint chk_topics_recall_accuracy_bounds
      check (recall_accuracy is null or recall_accuracy between 0 and 100) not valid;
  end if;
end $$;

-- 2. Topic Question Bank table
create table if not exists public.topic_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  topic_id uuid references public.topics (id) on delete cascade,
  question_text text not null,
  answer_text text not null default '',
  question_type text not null default 'Short Answer' check (
    question_type in (
      'MCQ',
      'Short Answer',
      'Long Answer',
      'Numerical',
      'Practical',
      'Important Exam Question'
    )
  ),
  difficulty text not null default 'Medium' check (difficulty in ('Easy', 'Medium', 'Hard')),
  marks integer not null default 5 check (marks between 1 and 100),
  tags text default '',
  practice_count integer not null default 0 check (practice_count >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  last_practiced_at timestamptz,
  last_mistake_note text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Performance indexes
create index if not exists idx_topic_questions_user_subject
  on public.topic_questions (user_id, subject_id);

create index if not exists idx_topic_questions_user_topic
  on public.topic_questions (user_id, topic_id)
  where topic_id is not null;

-- 4. Triggers (updated_at + ownership integrity)
drop trigger if exists trg_topic_questions_set_updated_at on public.topic_questions;
create trigger trg_topic_questions_set_updated_at
  before update on public.topic_questions
  for each row execute function public.set_updated_at();

create or replace function public.validate_topic_question_ownership()
returns trigger
language plpgsql
security invoker set search_path = public
as $$
begin
  if not exists (
    select 1 from public.subjects s
    where s.id = new.subject_id and s.user_id = new.user_id
  ) then
    raise exception 'Referenced subject does not belong to the question owner.'
      using errcode = '42501';
  end if;

  if new.topic_id is not null and not exists (
    select 1
    from public.topics t
    join public.units u on u.id = t.unit_id
    join public.subjects s on s.id = u.subject_id
    where t.id = new.topic_id
      and s.id = new.subject_id
      and s.user_id = new.user_id
  ) then
    raise exception 'Referenced topic does not belong to the selected subject and owner.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_topic_questions_validate_ownership on public.topic_questions;
create trigger trg_topic_questions_validate_ownership
  before insert or update on public.topic_questions
  for each row execute function public.validate_topic_question_ownership();

-- 5. Row Level Security
alter table public.topic_questions enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'topic_questions'
      and policyname = 'Users can manage own topic questions'
  ) then
    create policy "Users can manage own topic questions"
      on public.topic_questions for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;


-- >>> 007_subject_archive.sql <<<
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


-- >>> 008_ai_academic_structure.sql <<<
-- ============================================================================
-- 008_ai_academic_structure.sql
-- Additive, non-destructive schema for Automated Academic Intelligence &
-- Syllabus Processing:
--   1. Creates public.academic_documents (metadata, SHA-256 cache, RLS)
--   2. Extends public.subjects with structured syllabus metadata
--   3. Extends public.topics with nested subtopics (parent_topic_id),
--      descriptions, learning_objectives, topic_type, prerequisites & provenance
--   4. Safely configures private Supabase Storage policies for academic-docs
-- Prerequisite: Run 001_initial_schema.sql through 002_ownership_and_integrity.sql.
-- ============================================================================

do $$
begin
  if to_regclass('public.subjects') is null or to_regclass('public.topics') is null then
    raise exception 'Base tables (public.subjects / public.topics) do not exist yet. Run 001_initial_schema.sql first.';
  end if;

  if to_regprocedure('public.set_updated_at()') is null then
    raise exception 'Helper function public.set_updated_at() does not exist yet. Run 002_ownership_and_integrity.sql first.';
  end if;
end $$;

-- 1. Academic Documents tracking & caching table
create table if not exists public.academic_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  file_name text not null,
  file_type text not null default 'text/plain',
  file_size_bytes integer not null default 0 check (file_size_bytes >= 0),
  content_hash text not null default '',
  storage_path text,
  document_kind text not null default 'syllabus' check (
    document_kind in (
      'syllabus',
      'semester_syllabus',
      'unit_syllabus',
      'exam_paper',
      'assignment',
      'notes'
    )
  ),
  status text not null default 'uploaded' check (
    status in ('uploaded', 'extracting', 'analyzing', 'ready', 'applied', 'failed')
  ),
  extraction_method text not null default 'local_text',
  extraction_confidence numeric(4, 3),
  extracted_text_preview text not null default '',
  structured_payload jsonb,
  error_message text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_academic_documents_user_created
  on public.academic_documents (user_id, created_at desc);

create index if not exists idx_academic_documents_user_hash
  on public.academic_documents (user_id, content_hash)
  where content_hash <> '';

drop trigger if exists trg_academic_documents_set_updated_at on public.academic_documents;
create trigger trg_academic_documents_set_updated_at
  before update on public.academic_documents
  for each row execute function public.set_updated_at();

alter table public.academic_documents enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'academic_documents'
      and policyname = 'Users can manage own academic documents'
  ) then
    create policy "Users can manage own academic documents"
      on public.academic_documents for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- 2. Extend public.subjects with structured syllabus metadata
alter table public.subjects
  add column if not exists credits numeric(4, 1),
  add column if not exists course_outcomes jsonb not null default '[]'::jsonb,
  add column if not exists reference_materials jsonb not null default '[]'::jsonb,
  add column if not exists practical_work jsonb not null default '[]'::jsonb,
  add column if not exists marks_distribution jsonb,
  add column if not exists source_document_id uuid references public.academic_documents (id) on delete set null;

-- 3. Extend public.topics with nested subtopics, objectives, type & provenance
alter table public.topics
  add column if not exists parent_topic_id uuid references public.topics (id) on delete cascade,
  add column if not exists description text not null default '',
  add column if not exists learning_objectives jsonb not null default '[]'::jsonb,
  add column if not exists topic_type text not null default 'Theory',
  add column if not exists importance text not null default 'Core',
  add column if not exists prerequisites jsonb not null default '[]'::jsonb,
  add column if not exists provenance text not null default 'manual',
  add column if not exists extraction_confidence numeric(4, 3),
  add column if not exists source_document_id uuid references public.academic_documents (id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_topics_topic_type'
  ) then
    alter table public.topics
      add constraint chk_topics_topic_type
      check (topic_type in ('Theory', 'Numerical', 'Programming', 'Practical')) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_topics_importance'
  ) then
    alter table public.topics
      add constraint chk_topics_importance
      check (importance in ('Core', 'High Yield', 'Supporting')) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_topics_provenance'
  ) then
    alter table public.topics
      add constraint chk_topics_provenance
      check (provenance in ('manual', 'extracted', 'inferred', 'generated')) not valid;
  end if;
end $$;

create index if not exists idx_topics_unit_parent
  on public.topics (unit_id, parent_topic_id);

-- 4. Private Storage Bucket & user-scoped RLS for uploaded academic documents
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit)
  values ('academic-docs', 'academic-docs', false, 15728640)
  on conflict (id) do nothing;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Users manage own academic docs'
  ) then
    create policy "Users manage own academic docs"
      on storage.objects for all
      using (
        bucket_id = 'academic-docs'
        and (storage.foldername(name))[1] = auth.uid()::text
      )
      with check (
        bucket_id = 'academic-docs'
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;
exception
  when others then
    raise notice 'Skipped automatic storage bucket/policy creation (configure private academic-docs bucket in Dashboard if needed): %', sqlerrm;
end $$;


-- >>> 009_question_provenance.sql <<<
-- ============================================================================
-- 009_question_provenance.sql
-- Additive provenance tracking on public.topic_questions so extracted past-paper
-- questions and AI-generated practice questions remain strictly separated.
-- Prerequisite: Run 006_question_bank_and_recall.sql and 008_ai_academic_structure.sql.
-- ============================================================================

do $$
begin
  if to_regclass('public.topic_questions') is null then
    raise exception 'Base table public.topic_questions does not exist yet. Run 006_question_bank_and_recall.sql first.';
  end if;
end $$;

alter table public.topic_questions
  add column if not exists unit_id uuid references public.units (id) on delete set null,
  add column if not exists source_type text not null default 'manual',
  add column if not exists source_reference text not null default '',
  add column if not exists source_document_id uuid references public.academic_documents (id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_topic_questions_source_type'
  ) then
    alter table public.topic_questions
      add constraint chk_topic_questions_source_type
      check (source_type in ('manual', 'extracted', 'ai_generated')) not valid;
  end if;
end $$;

create index if not exists idx_topic_questions_user_source_type
  on public.topic_questions (user_id, source_type);

create index if not exists idx_topic_questions_user_unit
  on public.topic_questions (user_id, unit_id)
  where unit_id is not null;


-- >>> 010_topic_study_materials.sql <<<
-- ============================================================================
-- 010_topic_study_materials.sql
-- Additive schema for Topic Notes, Summaries, Flashcards, Formulas, and
-- Exam Answer Aids with explicit source provenance separation.
-- Prerequisite: Run 001_initial_schema.sql, 002_ownership_and_integrity.sql,
--               and 008_ai_academic_structure.sql.
-- ============================================================================

do $$
begin
  if to_regclass('public.topics') is null or to_regclass('public.subjects') is null then
    raise exception 'Base tables (public.subjects / public.topics) do not exist yet.';
  end if;
end $$;

create table if not exists public.topic_study_materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete cascade,
  source_document_id uuid references public.academic_documents (id) on delete set null,
  material_type text not null check (
    material_type in (
      'detailed_notes',
      'short_notes',
      'exam_answer',
      'summary',
      'flashcards',
      'formulas',
      'revision_notes'
    )
  ),
  title text not null,
  content text not null default '',
  structured_items jsonb not null default '[]'::jsonb,
  provenance text not null default 'ai_generated' check (
    provenance in ('source_based', 'ai_generated')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_topic_study_materials_user_topic
  on public.topic_study_materials (user_id, topic_id, created_at desc);

drop trigger if exists trg_topic_study_materials_set_updated_at on public.topic_study_materials;
create trigger trg_topic_study_materials_set_updated_at
  before update on public.topic_study_materials
  for each row execute function public.set_updated_at();

create or replace function public.validate_topic_material_ownership()
returns trigger
language plpgsql
security invoker set search_path = public
as $$
begin
  if not exists (
    select 1 from public.subjects s
    where s.id = new.subject_id and s.user_id = new.user_id
  ) then
    raise exception 'Referenced subject does not belong to the material owner.'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.topics t
    join public.units u on u.id = t.unit_id
    join public.subjects s on s.id = u.subject_id
    where t.id = new.topic_id
      and s.id = new.subject_id
      and s.user_id = new.user_id
  ) then
    raise exception 'Referenced topic does not belong to the selected subject and owner.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_topic_study_materials_validate_ownership on public.topic_study_materials;
create trigger trg_topic_study_materials_validate_ownership
  before insert or update on public.topic_study_materials
  for each row execute function public.validate_topic_material_ownership();

alter table public.topic_study_materials enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'topic_study_materials'
      and policyname = 'Users can manage own study materials'
  ) then
    create policy "Users can manage own study materials"
      on public.topic_study_materials for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;


-- >>> 011_quiz_attempts.sql <<<
-- ============================================================================
-- 011_quiz_attempts.sql
-- Stores quiz attempts across Topic, Unit, Subject, and Entire Syllabus scopes
-- to feed mastery, weakness detection, confidence, and revision adaptation.
-- Prerequisite: Run 001_initial_schema.sql first.
-- ============================================================================

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  scope_type text not null default 'topic' check (
    scope_type in ('topic', 'unit', 'subject', 'syllabus')
  ),
  scope_label text not null default '',
  total_questions integer not null check (total_questions >= 1),
  correct_count integer not null default 0 check (correct_count >= 0),
  score_pct integer not null default 0 check (score_pct between 0 and 100),
  weak_topic_ids jsonb not null default '[]'::jsonb,
  questions_payload jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_quiz_attempts_user_created
  on public.quiz_attempts (user_id, created_at desc);

alter table public.quiz_attempts enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'quiz_attempts'
      and policyname = 'Users can manage own quiz attempts'
  ) then
    create policy "Users can manage own quiz attempts"
      on public.quiz_attempts for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;

-- Ensure API roles have explicit table permissions for PostgREST exposure
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on table
  public.profiles,
  public.subjects,
  public.units,
  public.topics,
  public.exams,
  public.tasks,
  public.study_sessions,
  public.study_goals,
  public.topic_questions,
  public.academic_documents,
  public.topic_study_materials,
  public.quiz_attempts
to authenticated, service_role;

-- Backfill profiles for existing auth.users accounts (safe if tables were recreated)
insert into public.profiles (id, full_name, email)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', ''),
  coalesce(u.email, '')
from auth.users u
on conflict (id) do nothing;

-- Reload PostgREST schema cache so newly created tables are immediately accessible via API
notify pgrst, 'reload schema';

