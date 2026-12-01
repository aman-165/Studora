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
