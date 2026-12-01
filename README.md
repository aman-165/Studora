# EXAM TRACKER

**"Stay on Track. Never Fall Back."**

EXAM TRACKER is an academic productivity platform built for students to organize their semester, track unit-by-unit syllabus completion, manage study tasks and schedules, monitor exam countdowns, run Pomodoro focus sessions, and prioritize high-risk subjects before exam day.

## Tech Stack

- **Frontend:** React 19, Vite 7, React Router DOM, Tailwind CSS v4, Lucide React, Framer Motion, Recharts
- **Testing:** Vitest
- **Backend & Database:** Supabase (PostgreSQL + Row Level Security)
- **Authentication:** Supabase Auth (Email/Password signup, login, remember-me persistence, password reset, protected routes, auto-created profiles)

## Key Features

- **Subjects & Syllabus Tracker:** Unit-and-topic breakdown, confidence & difficulty tracking, and `+1d / +3d / +7d / +14d` spaced revision scheduling.
- **Exam Readiness & Countdowns:** Automated readiness scores combining syllabus coverage, confidence, and overdue tasks.
- **Smart Study Planner & Pomodoro Timer:** Rule-based weekly study plan generator, unified Focus Timer session completion, and overdue/missed session alerts.
- **Analytics, Notifications & Export:** Weakest-subject and trend insights, live in-app notification bell with customizable alert categories, `Ctrl/Cmd + K` quick-search command palette, and full JSON backup / CSV exports in **Settings**.

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase project credentials:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Set Up & Migrate the Supabase Database

Open the **SQL Editor** in your Supabase Dashboard and execute the versioned migrations in order (see [`supabase/migrations/README.md`](supabase/migrations/README.md) for verification queries and rollback notes):

1. [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) (idempotent baseline schema, RLS policies, and `handle_new_user` trigger — equivalent to [`supabase/schema.sql`](supabase/schema.sql))
2. [`supabase/migrations/002_ownership_and_integrity.sql`](supabase/migrations/002_ownership_and_integrity.sql) (cross-user ownership triggers, `updated_at` triggers, `status`/`completed` sync, and `NOT VALID` check constraints)
3. [`supabase/migrations/003_performance_indexes.sql`](supabase/migrations/003_performance_indexes.sql) (foreign-key and analytics indexes)
4. [`supabase/migrations/004_spaced_revision.sql`](supabase/migrations/004_spaced_revision.sql) (spaced revision tracking columns and index on `public.topics`)
5. [`supabase/migrations/005_integrity_and_audit_polish.sql`](supabase/migrations/005_integrity_and_audit_polish.sql) (`units.updated_at` trigger, `tasks(user_id, topic_id)` index, and safe constraint validation)
6. [`supabase/migrations/006_question_bank_and_recall.sql`](supabase/migrations/006_question_bank_and_recall.sql) (Topic Question Bank `public.topic_questions` table, RLS, and `topics.recall_accuracy`)
7. [`supabase/migrations/007_subject_archive.sql`](supabase/migrations/007_subject_archive.sql) (non-destructive subject/semester archive flags on `public.subjects`)
8. [`supabase/migrations/008_ai_academic_structure.sql`](supabase/migrations/008_ai_academic_structure.sql) (Central Document Library `public.academic_documents`, `academic-docs` Storage policies, nested subtopics, course outcomes)
9. [`supabase/migrations/009_question_provenance.sql`](supabase/migrations/009_question_provenance.sql) (question provenance `extracted` vs `ai_generated`)
10. [`supabase/migrations/010_topic_study_materials.sql`](supabase/migrations/010_topic_study_materials.sql) (`public.topic_study_materials` notes, flashcards, formulas, summaries)
11. [`supabase/migrations/011_quiz_attempts.sql`](supabase/migrations/011_quiz_attempts.sql) (`public.quiz_attempts` persistent quiz scoring)

Or run the consolidated [`supabase/migrations/ALL_IN_ONE_SETUP.sql`](supabase/migrations/ALL_IN_ONE_SETUP.sql) script once on a fresh project.

### 4. Run Locally

```bash
npm run dev
```

### 5. Run Tests

```bash
npm test
```

### 6. Build for Production

```bash
npm run build
npm run preview
```

## Deployment Notes

- `vercel.json` is included so client-side React Router routes rewrite cleanly to `/index.html` with HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your hosting provider's environment settings.
- Deploy the AI Edge Function (`supabase functions deploy academic-ai`) and set `GEMINI_API_KEY` or `OPENAI_API_KEY` (plus optional comma-separated `ALLOWED_ORIGINS`) in Supabase Edge Function secrets for remote OCR and AI document intelligence. Local deterministic fallback remains available when offline or unconfigured.
- In Supabase **Authentication -> URL Configuration**, add your production domain and `/reset-password` to the allowed Redirect URLs.
