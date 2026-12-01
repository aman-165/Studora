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
