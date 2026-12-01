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
