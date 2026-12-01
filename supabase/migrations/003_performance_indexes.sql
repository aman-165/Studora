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
