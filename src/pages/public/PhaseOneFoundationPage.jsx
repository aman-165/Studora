import { motion } from 'framer-motion';
import {
  CheckCircle2,
  FolderTree,
  Layers,
  Palette,
  Route,
  ShieldCheck,
  Sparkles,
  Type,
} from 'lucide-react';
import { APP_CONFIG } from '@/lib/constants';
import { cn } from '@/utils/cn';

const STACK_CHECKS = [
  {
    name: 'React + Vite',
    detail: 'Modern ESM build pipeline with @ alias resolution',
    icon: Sparkles,
  },
  {
    name: 'Tailwind CSS + Tokens',
    detail: 'CSS variable design system mapped to Tailwind theme',
    icon: Palette,
  },
  {
    name: 'React Router DOM',
    detail: 'Centralized public & protected route configuration',
    icon: Route,
  },
  {
    name: 'Framer Motion + Lucide',
    detail: 'Accessible animations respecting reduced motion',
    icon: Layers,
  },
  {
    name: 'Supabase Ready',
    detail: 'Environment template configured for auth & PostgreSQL',
    icon: ShieldCheck,
  },
  {
    name: 'Modular Architecture',
    detail: 'Feature-grouped components, services, hooks & layouts',
    icon: FolderTree,
  },
];

const COLOR_TOKENS = [
  {
    label: 'Primary (Deep Slate)',
    token: '--color-primary',
    hex: '#0F172A',
    swatchClass: 'bg-primary',
  },
  {
    label: 'Accent (Electric Blue)',
    token: '--color-accent',
    hex: '#2563EB',
    swatchClass: 'bg-accent',
  },
  {
    label: 'Success (Green)',
    token: '--color-success',
    hex: '#16A34A',
    swatchClass: 'bg-success',
  },
  {
    label: 'Warning (Amber)',
    token: '--color-warning',
    hex: '#D97706',
    swatchClass: 'bg-warning',
  },
  {
    label: 'Danger (Red)',
    token: '--color-danger',
    hex: '#DC2626',
    swatchClass: 'bg-danger',
  },
  {
    label: 'Background (Off-White)',
    token: '--color-bg',
    hex: '#F8FAFC',
    swatchClass: 'bg-bg border border-border-strong',
  },
];

const FOLDER_TREE = [
  'src/assets',
  'src/components/{common,layout,dashboard,subjects,planner,tasks,analytics}',
  'src/pages/{public,dashboard}',
  'src/layouts',
  'src/context',
  'src/hooks',
  'src/services',
  'src/utils',
  'src/lib',
  'src/routes',
  'src/styles',
];

export default function PhaseOneFoundationPage() {
  return (
    <div className="min-h-screen bg-bg text-text">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <img
              src="/branding/studora-symbol.svg"
              alt="STUDORA logo"
              className="h-9 w-9 shrink-0 object-contain"
            />
            <div>
              <span className="font-display text-base font-bold tracking-tight text-primary">
                {APP_CONFIG.name}
              </span>
              <p className="hidden text-xs text-text-muted sm:block">
                {APP_CONFIG.tagline}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-border bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Phase 1 Complete
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* Hero / Phase Summary */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-xl border border-border bg-surface p-6 shadow-xs sm:p-8"
        >
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              Phase 1 — Foundation & Design System
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              {APP_CONFIG.name}: Architecture & Tokens Ready
            </h1>
            <p className="text-sm leading-relaxed text-text-secondary sm:text-base">
              {APP_CONFIG.description} This foundation establishes our React + Vite
              workspace, Tailwind CSS theme configuration, CSS variable design tokens,
              typography hierarchy, Lucide iconography, Framer Motion accessibility
              config, and modular folder structure.
            </p>
          </div>
        </motion.section>

        {/* Stack Verification Grid */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-primary">
            Configured Stack & Tooling
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STACK_CHECKS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.name}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                  className="flex items-start gap-3.5 rounded-xl border border-border bg-surface p-4 shadow-xs"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-primary">
                      {item.name}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
                      {item.detail}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Design System Preview: Colors & Typography */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Color Tokens */}
          <div className="rounded-xl border border-border bg-surface p-6 shadow-xs">
            <div className="mb-4 flex items-center gap-2">
              <Palette className="h-4.5 w-4.5 text-accent" />
              <h2 className="font-display text-base font-semibold text-primary">
                Design System Color Palette
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {COLOR_TOKENS.map((color) => (
                <div
                  key={color.token}
                  className="flex items-center gap-3 rounded-lg border border-border p-2.5"
                >
                  <div
                    className={cn('h-9 w-9 shrink-0 rounded-md', color.swatchClass)}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-primary">
                      {color.label}
                    </p>
                    <p className="truncate font-mono text-[11px] text-text-muted">
                      {color.hex} · {color.token}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Typography Hierarchy */}
          <div className="rounded-xl border border-border bg-surface p-6 shadow-xs">
            <div className="mb-4 flex items-center gap-2">
              <Type className="h-4.5 w-4.5 text-accent" />
              <h2 className="font-display text-base font-semibold text-primary">
                Typography Hierarchy
              </h2>
            </div>
            <div className="space-y-3 divide-y divide-border">
              <div className="pb-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Page Heading (Plus Jakarta Sans)
                </span>
                <p className="font-display text-xl font-bold text-primary">
                  Your Semester. Your Strategy.
                </p>
              </div>
              <div className="py-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Body & Secondary Text (Inter)
                </span>
                <p className="text-sm text-text-secondary">
                  Track syllabus units, prioritize exams, and build steady study
                  streaks.
                </p>
              </div>
              <div className="pt-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Tabular Statistics
                </span>
                <div className="mt-1 flex items-baseline gap-6">
                  <span className="tabular-nums font-display text-2xl font-bold text-primary">
                    84.5%
                  </span>
                  <span className="tabular-nums text-sm font-medium text-success">
                    +12.4 hrs this week
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Architecture Preview */}
        <section className="rounded-xl border border-border bg-surface p-6 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <FolderTree className="h-4.5 w-4.5 text-accent" />
            <h2 className="font-display text-base font-semibold text-primary">
              Project Folder Structure
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {FOLDER_TREE.map((folder) => (
              <div
                key={folder}
                className="rounded-md border border-border bg-bg px-3 py-2 font-mono text-xs text-text-secondary"
              >
                {folder}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
