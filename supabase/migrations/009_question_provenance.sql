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
