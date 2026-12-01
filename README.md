# STUDORA — Your Study Life, Organized

**Plan smarter. Track your syllabus. Stay prepared before exam day.**

STUDORA is a student academic productivity workspace for organizing semester subjects, tracking syllabus completion, planning study sessions, managing tasks and exams, and understanding study progress.

<p align="center">
  <img src="public/branding/studora-logo.png" alt="STUDORA logo" width="360" />
</p>

<p align="center">
  <a href="https://studora-one.vercel.app/">Live Website</a> •
  <a href="https://github.com/aman-165/Studora">GitHub Repository</a>
</p>

## Product Overview

The following illustration summarizes the main areas of the STUDORA workspace. It is a documentation graphic based on the supplied application source and feature descriptions, **not a captured screenshot of a live or authenticated account**.

<p align="center">
  <img src="docs/screenshots/studora-feature-overview.svg" alt="Illustrative STUDORA workspace feature overview" width="100%" />
</p>

## What STUDORA Helps You Do

- Organize a semester with subjects, units, and topics.
- Track syllabus progress and topic confidence/difficulty.
- Schedule spaced revisions at **+1, +3, +7, and +14 days**.
- Manage tasks, assignments, and priorities.
- Track upcoming exams and exam readiness.
- Build daily or weekly study plans and adapt when sessions are missed.
- Run focused Pomodoro sessions and review study history.
- Explore study analytics, consistency, weak topics, and trends.
- Store academic documents, syllabuses, notes, and exam papers in a learning library.
- Back up data as JSON and export selected records as CSV from Settings.

## Core Workspace Areas

| Area | Purpose |
|---|---|
| Overview | Daily academic dashboard, recommendations, study plan, and priorities |
| Subjects | Manage courses, syllabus structures, units, and topics |
| Study Planner | Create and adapt daily/weekly study sessions |
| Tasks | Organize assignments, revision work, and practice tasks |
| Exams | Manage exam dates, countdowns, and readiness |
| Focus | Run focus sessions and Pomodoro cycles |
| Progress | Review study time, consistency, subject-level insights, and trends |
| Learning Library | Upload and organize academic documents and materials |
| History | Review completed study sessions |
| Profile & Settings | Manage student details, preferences, notifications, themes, and exports |

## Technology Stack

- **Frontend:** React 19, Vite 7, React Router DOM 7
- **Styling:** Tailwind CSS v4
- **UI & Motion:** Lucide React, Framer Motion
- **Charts:** Recharts
- **Backend & Database:** Supabase (PostgreSQL and Row Level Security)
- **Authentication:** Supabase Auth (email/password, remember-me persistence, password reset, protected routes)
- **Document processing:** PDF.js, Mammoth, and JSZip
- **Testing:** Vitest
- **Deployment:** Vercel

## Getting Started Locally

### Requirements

- Node.js (use a current LTS release)
- npm
- A Supabase project for authentication and persistent data

### 1. Clone the repository

```bash
git clone https://github.com/aman-165/Studora.git
cd Studora
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env` and provide your own Supabase project values:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

`VITE_` variables are included in the browser bundle. Use only the Supabase publishable/anon key in the frontend. **Never expose a Supabase `service_role` key or AI provider secret in client-side code or commit secrets to Git.**

### 4. Set up the Supabase database

Run the consolidated setup script in the Supabase Dashboard SQL Editor:

```text
supabase/migrations/ALL_IN_ONE_SETUP.sql
```

For an existing project or a migration-by-migration setup, follow [`supabase/migrations/README.md`](supabase/migrations/README.md) and apply the migrations in their documented order. The repository also includes [`supabase/schema.sql`](supabase/schema.sql) as the baseline schema.

### 5. Configure the AI Edge Function (optional for remote AI processing)

The repository includes the `academic-ai` Supabase Edge Function. Deploy it with the Supabase CLI:

```bash
supabase functions deploy academic-ai
```

Configure the required provider secret in Supabase Edge Function secrets, for example `GEMINI_API_KEY` or `OPENAI_API_KEY`. Do not add provider secrets to `.env` variables consumed by the browser. The code includes a local deterministic fallback for some flows when remote AI is unavailable or not configured.

### 6. Start the development server

```bash
npm run dev
```

Vite prints the local development URL in the terminal.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create the production build |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run the Vitest test suite once |
| `npm run test:watch` | Run Vitest in watch mode |

## Deployment

The live application is hosted at **[studora-one.vercel.app](https://studora-one.vercel.app/)**.

For your own deployment:

1. Import the GitHub repository into Vercel.
2. Set the Supabase frontend environment variables in the Vercel project settings.
3. Deploy the app using the Vite build configuration.
4. In Supabase Authentication URL Configuration, allow the production domain and the `/reset-password` redirect route.
5. Deploy and configure the `academic-ai` Edge Function only if remote AI document processing is required.

The included `vercel.json` provides client-side route rewrites to `/index.html` and response security headers.

## Security & Data Isolation

The database uses Supabase Row Level Security (RLS), and the migrations include ownership/integrity safeguards for user-owned academic data. Review the SQL policies and migration notes before adapting the schema for another Supabase project. Keep private secrets in Supabase/Vercel server-side secret configuration, not in frontend variables.

## Repository Structure

```text
Studora/
├── public/                  # Public branding and static assets
├── src/
│   ├── components/          # Reusable UI components by feature
│   ├── context/             # Authentication, timer, and toast providers
│   ├── hooks/               # Shared React hooks
│   ├── layouts/             # Public, auth, and dashboard layouts
│   ├── lib/                 # App constants, navigation, Supabase client
│   ├── pages/               # Public and protected application pages
│   ├── routes/               # React Router configuration
│   ├── services/             # Data access, analytics, planner, AI services
│   ├── styles/               # Design tokens and style fixes
│   └── utils/                # Planning, analytics, validation, and helpers
├── supabase/
│   ├── functions/            # Edge Functions
│   ├── migrations/           # Ordered database migrations
│   └── schema.sql            # Baseline schema
├── .env.example
├── vercel.json
└── vite.config.js
```

## Project Ownership & License

**Proprietary — All Rights Reserved.** This repository is not released under an open-source license. No general permission is granted to copy, modify, redistribute, sublicense, or commercially use this project without prior written permission from the copyright holder. Third-party dependencies remain subject to their respective licenses and terms.

---

<p align="center">Built to make semester planning clearer and study progress easier to act on.</p>
