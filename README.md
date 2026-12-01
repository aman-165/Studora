<!-- STUDORA README | Keep this file concise, visual, and easy to maintain. -->

<div align="center">
  <img src="public/branding/studora-logo.png" alt="STUDORA" width="260" />

  <h1>STUDORA</h1>
  <p><strong>Your study life, organized.</strong></p>
  <p>Plan your semester, stay on top of your syllabus, and turn study goals into steady progress.</p>

  <p>
    <a href="https://studora-one.vercel.app/"><img src="https://img.shields.io/badge/OPEN%20STUDORA-Live%20App-4F46E5?style=for-the-badge&logo=vercel&logoColor=white" alt="Open the live app" /></a>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=111827" alt="React 19" />
    <img src="https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 7" />
    <img src="https://img.shields.io/badge/Supabase-Backend-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  </p>
</div>

---

## What is STUDORA?

STUDORA is an academic productivity workspace designed to make semester planning less overwhelming. It brings subjects, syllabus progress, study plans, tasks, exam preparation, focus sessions, and learning resources into one connected place.

Instead of only recording what you have studied, STUDORA helps you decide **what to study next**.

## Product Preview

<p align="center">
  <img src="docs/images/studora-product-preview.svg" alt="STUDORA dashboard product preview" width="100%" />
</p>

<p align="center"><sub>Illustrative preview using sample study data from the landing-page component.</sub></p>

## Built for the full study cycle

| Plan | Learn | Review |
|:--|:--|:--|
| **Smart Study Planner** — Build daily or weekly sessions, link them to subjects, and adapt when plans change. | **Structured Syllabus** — Organize semesters into subjects, units, topics, and nested subtopics. | **Spaced Revision** — Schedule revision cycles and record topic confidence. |
| **Tasks & Goals** — Keep assignments, practice work, and study targets visible. | **Learning Library** — Organize syllabuses, notes, assignments, and exam papers. | **Question Bank & Quizzes** — Practice topic questions, review mistakes, and track quiz attempts. |
| **Exam Countdown** — Keep exam dates and readiness in view. | **Study Materials** — Work with notes, summaries, flashcards, formulas, and revision material. | **Progress Analytics** — Review study time, subject balance, consistency, and weak areas. |

### More tools that support consistency

- **Focus Timer:** Pomodoro-style focus sessions with completed sessions saved to study history.
- **Study recommendations:** Surface useful next steps based on subjects, exams, tasks, and progress.
- **Document intelligence:** Optional AI-assisted academic document processing through a Supabase Edge Function.
- **Quick search & notifications:** Find workspace items quickly and stay aware of relevant updates.
- **Data portability:** Export supported records as CSV and create a JSON backup from Settings.
- **Account separation:** Supabase authentication and Row Level Security protect user-owned academic records.

## How it works

1. **Set up your semester** — Add subjects, units, topics, and exam dates.
2. **Map your syllabus** — Track topic status, difficulty, confidence, and revision needs.
3. **Plan your time** — Create focused sessions and keep tasks connected to subjects.
4. **Study actively** — Use the focus timer, learning materials, question bank, and quizzes.
5. **Review and adjust** — Use progress insights and recommendations to decide what comes next.

## Tech stack

| Layer | Tools |
|:--|:--|
| Frontend | React 19, Vite 7, React Router DOM 7 |
| Styling | Tailwind CSS v4 |
| UI & motion | Lucide React, Framer Motion |
| Charts | Recharts |
| Backend | Supabase, PostgreSQL, Row Level Security |
| Authentication | Supabase Auth |
| Document processing | PDF.js, Mammoth, JSZip |
| Testing | Vitest |
| Hosting | Vercel |

## Run locally

### Prerequisites

- Node.js (current LTS recommended)
- npm
- A Supabase project

### 1. Clone the repository

```bash
git clone https://github.com/aman-165/Studora.git
cd Studora
```

### 2. Install packages

```bash
npm install
```

### 3. Add environment variables

Copy `.env.example` to `.env` and add your Supabase project details:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

> **Security:** Variables prefixed with `VITE_` are exposed to the browser. Use only the Supabase publishable/anon key here. Never put a `service_role` key or AI provider secret in frontend code or commit secrets to Git.

### 4. Set up the database

In your Supabase Dashboard, open **SQL Editor** and run:

```text
supabase/migrations/ALL_IN_ONE_SETUP.sql
```

For a migration-by-migration setup, verification queries, and rollback notes, follow [`supabase/migrations/README.md`](supabase/migrations/README.md).

### 5. Start the app

```bash
npm run dev
```

Vite will print the local development URL in your terminal.

## Useful commands

| Command | What it does |
|:--|:--|
| `npm run dev` | Start the development server |
| `npm run build` | Build the production app |
| `npm run preview` | Preview the production build |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Run tests in watch mode |

## Optional: AI document processing

STUDORA includes the `academic-ai` Supabase Edge Function for remote AI-assisted academic document processing.

Deploy it with the Supabase CLI:

```bash
supabase functions deploy academic-ai
```

Then configure your chosen provider secret (such as `GEMINI_API_KEY` or `OPENAI_API_KEY`) in **Supabase Edge Function Secrets**. Do not add these secrets to Vite's `VITE_*` environment variables. Some document workflows also include a local fallback when remote AI is unavailable or not configured.

## Deploy with Vercel

1. Import the repository into Vercel.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the project environment variables.
3. Deploy with the Vite project settings.
4. In Supabase **Authentication → URL Configuration**, add your deployed domain and the `/reset-password` redirect URL.
5. Deploy the `academic-ai` Edge Function separately only when remote AI processing is required.

The repository includes `vercel.json` for client-side route rewrites and response security headers.

## Project structure

```text
Studora/
├── public/                  # Branding and static assets
├── src/
│   ├── components/          # Shared UI and feature components
│   ├── context/             # Authentication, focus timer, and toast state
│   ├── hooks/               # Reusable React hooks
│   ├── layouts/             # Public, authentication, and dashboard layouts
│   ├── lib/                 # Supabase client, routes, and constants
│   ├── pages/
│   │   ├── dashboard/       # Protected study workspace pages
│   │   └── public/          # Landing page and authentication pages
│   ├── routes/              # Application route configuration
│   ├── services/            # Data, analytics, planning, and AI services
│   ├── styles/              # Design tokens and style fixes
│   └── utils/               # Planning, revision, analytics, and validation logic
└── supabase/
    ├── functions/           # Edge Functions
    └── migrations/          # Versioned database migrations
```

## Security & project usage

The database migrations use Supabase Row Level Security and ownership checks for user-owned academic data. Review the policies and migration notes before connecting a different Supabase project.

This repository is maintained as a private project and does not currently include an open-source license. Third-party libraries and services remain subject to their own licenses and terms.

---

<div align="center">
  <p><strong>Make your next study step clear.</strong></p>
  <a href="https://studora-one.vercel.app/">Explore STUDORA →</a>
</div>
