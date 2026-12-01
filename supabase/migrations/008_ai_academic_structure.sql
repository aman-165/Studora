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
