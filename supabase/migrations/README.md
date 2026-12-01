# Supabase Database Migrations

This directory holds versioned, non-destructive PostgreSQL migrations for **EXAM TRACKER**.

> **Quick Setup (Recommended):** Paste [`ALL_IN_ONE_SETUP.sql`](./ALL_IN_ONE_SETUP.sql) directly into the **Supabase Dashboard -> SQL Editor** to apply or upgrade `001` through `011` in one safe idempotent run.

## Migration Order

1. **`001_initial_schema.sql`** — Idempotent baseline schema (`profiles`, `subjects`, `units`, `topics`, `exams`, `tasks`, `study_sessions`, `study_goals`), `handle_new_user()` trigger, and Row Level Security policies.
2. **`002_ownership_and_integrity.sql`** — Backfills missing `profiles` goal/Pomodoro columns for older installs, adds `updated_at` triggers, cross-user/subject-topic ownership validation triggers on `exams`, `tasks`, and `study_sessions`, `status`/`completed` sync on `study_sessions`, and backward-compatible `NOT VALID` range/positivity check constraints.
3. **`003_performance_indexes.sql`** — Adds foreign-key and analytics composite indexes (`CREATE INDEX IF NOT EXISTS`).
4. **`004_spaced_revision.sql`** — Adds `revision_stage`, `next_revision_date`, `last_revised_at`, and `confidence_rating` columns, constraints, and index on `public.topics` for configurable spaced revision (`+1d / +3d / +7d / +14d`).
5. **`005_integrity_and_audit_polish.sql`** — Adds `updated_at` trigger on `public.units`, composite index `public.tasks (user_id, topic_id)`, and safely validates clean `NOT VALID` check constraints.
6. **`006_question_bank_and_recall.sql`** — Creates `public.topic_questions` (Topic Question Bank with MCQ/Short/Long/Numerical/Practical/Important types, marks, tags, practice/mistake stats, RLS & ownership trigger) and adds `topics.recall_accuracy`.
7. **`007_subject_archive.sql`** — Adds `is_archived` and `archived_at` columns plus active-subject index on `public.subjects`.
8. **`008_ai_academic_structure.sql`** — Adds `public.academic_documents` (file tracking, SHA-256 deduplication cache, RLS), extends `subjects` (`credits`, `course_outcomes`, `reference_materials`, `practical_work`, `marks_distribution`) and `topics` (`parent_topic_id` for subtopics, `description`, `learning_objectives`, `topic_type`, `importance`, `prerequisites`, `provenance`), and creates the private `academic-docs` storage bucket/policy.
9. **`009_question_provenance.sql`** — Extends `public.topic_questions` with `unit_id`, `source_type` (`manual` / `extracted` / `ai_generated`), `source_reference`, and `source_document_id` so past-paper questions are strictly separated from AI-generated practice questions.
10. **`010_topic_study_materials.sql`** — Creates `public.topic_study_materials` (notes, exam answers, summaries, flashcards, formulas, revision notes) with `provenance` (`source_based` vs `ai_generated`), ownership validation trigger, and RLS.
11. **`011_quiz_attempts.sql`** — Creates `public.quiz_attempts` with scope tracking (`topic`, `unit`, `subject`, `syllabus`), weak topic breakdown, and RLS for mastery and revision adaptation.

---

## Pre-Migration Verification (Read-Only)

Run this in your **Supabase Dashboard -> SQL Editor** before applying `002` and `003` to inspect existing tables and any legacy out-of-range rows:

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
order by table_name;

select tablename, policyname, cmd
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```

---

## Post-Migration Verification

After running migrations `002` through `005`, verify triggers and indexes exist:

```sql
select event_object_table as table_name, trigger_name
from information_schema.triggers
where trigger_schema = 'public'
order by event_object_table, trigger_name;

select tablename, indexname
from pg_indexes
where schemaname = 'public'
order by tablename, indexname;
```

## Rollback Notes

- All changes in `002` through `005` are additive (`ADD COLUMN IF NOT EXISTS`, `CREATE TRIGGER`, `ADD CONSTRAINT ... NOT VALID`, `CREATE INDEX IF NOT EXISTS`).
- No existing tables or rows are dropped or altered destructively.
- If a trigger or index needs to be reverted, drop only the named trigger/constraint/index (`DROP TRIGGER IF EXISTS ...`, `ALTER TABLE ... DROP CONSTRAINT IF EXISTS ...`, `DROP INDEX IF EXISTS ...`) without touching user data.
