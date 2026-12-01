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
