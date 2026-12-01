import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, BookOpen, CalendarDays, CheckCircle2, Sparkles } from 'lucide-react';
import { Card } from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { APP_CONFIG, ROUTES } from '@/lib/constants';
import '@/styles/auth-mobile-fix.css';

const LOGIN_BENEFITS = [
  ['01', 'Know what to study next', 'Plan your subjects and syllabus without the guesswork.'],
  ['02', 'Keep progress visible', 'Track topics, tasks, and exam readiness as you go.'],
  ['03', 'Build a steady routine', 'Turn focused study sessions into consistent progress.'],
];

export function AuthLayout({ title, subtitle, children, footer, variant = 'default' }) {
  const { isConfigured } = useAuth();

  const configWarning = !isConfigured && (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-warning-border bg-warning-soft p-3.5 text-xs text-text">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      <div className="space-y-1">
        <p className="font-semibold text-primary">Supabase environment variables required</p>
        <p className="leading-relaxed text-text-secondary">
          Copy <code className="font-mono">.env.example</code> to <code className="font-mono">.env</code>, add{' '}
          <code className="font-mono">VITE_SUPABASE_URL</code> and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>, and run{' '}
          <code className="font-mono">supabase/schema.sql</code> in your Supabase SQL Editor.
        </p>
      </div>
    </div>
  );

  if (variant === 'login') {
    return (
      <div className="fix-login relative min-h-screen overflow-hidden bg-bg">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-accent/5 blur-3xl" />
          <div className="absolute -bottom-48 -right-40 h-[30rem] w-[30rem] rounded-full bg-indigo-400/5 blur-3xl" />
        </div>

        <div className="fix-signup__inner relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-5 sm:px-6 lg:px-8">
          <header className="flex items-center justify-between gap-3">
            <Link to={ROUTES.LANDING} className="group inline-flex items-center gap-2.5 rounded-xl text-primary transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft ring-1 ring-accent/10 transition-transform group-hover:scale-105">
                <img src="/branding/studora-symbol.svg" alt="" className="h-7 w-7 object-contain" />
              </span>
              <span>
                <span className="block font-display text-base font-extrabold tracking-tight">{APP_CONFIG.name}</span>
                <span className="block text-[11px] text-text-muted">{APP_CONFIG.tagline}</span>
              </span>
            </Link>
            <Link to={ROUTES.SIGNUP} className="shrink-0 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-medium text-accent transition hover:bg-surface sm:px-3 sm:text-sm">
              <span className="hidden sm:inline text-text-secondary">New to STUDORA? </span><span className="font-semibold">Create account</span>
            </Link>
          </header>

          <main className="fix-login__main grid flex-1 content-center items-center gap-5 py-5 sm:gap-9 sm:py-9 lg:grid-cols-[minmax(0,1fr)_minmax(390px,480px)] lg:gap-14 lg:py-12">
            <section className="hidden lg:block">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-accent/15 bg-accent-soft/60 px-3 py-1.5 text-xs font-semibold text-accent">
                  <Sparkles className="h-3.5 w-3.5" /> Your semester, organized
                </div>
                <h2 className="mt-6 font-display text-4xl font-bold leading-[1.12] tracking-tight text-primary xl:text-5xl">
                  Welcome back. Let’s get your semester <span className="text-accent">back on track.</span>
                </h2>
                <p className="mt-5 max-w-lg text-base leading-7 text-text-secondary">
                  Sign in to see your plan, pick up where you left off, and make today’s study session count.
                </p>
                <div className="mt-8 space-y-3.5">
                  {LOGIN_BENEFITS.map(([number, heading, detail]) => (
                    <div key={number} className="flex gap-3.5 rounded-2xl border border-border/70 bg-surface/80 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-xs font-bold text-accent">{number}</span>
                      <div>
                        <h3 className="text-sm font-semibold text-primary">{heading}</h3>
                        <p className="mt-1 text-sm leading-5 text-text-secondary">{detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-text-muted">
                  <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-success" /> Your progress stays saved</span>
                  <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-success" /> One step at a time</span>
                </div>
              </div>
            </section>

            <section className="fix-login__form mx-auto w-full max-w-md">
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-4">
                {configWarning}
                <Card className="border-border/80 bg-surface p-5 shadow-lg shadow-primary/5 sm:p-7 lg:p-8">
                  <div className="mb-5 lg:mb-6">
                    <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent lg:hidden">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <h1 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title}</h1>
                    {subtitle && <p className="mt-2 text-sm leading-6 text-text-secondary">{subtitle}</p>}
                  </div>
                  {children}
                </Card>
                {footer && <div className="text-center text-sm text-text-secondary">{footer}</div>}
              </motion.div>
            </section>

            <section className="fix-login__support lg:hidden mt-0">
              <div className="rounded-2xl border border-accent/10 bg-accent-soft/35 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <CalendarDays className="h-4 w-4 text-accent" /> Your semester, in one place
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-surface/80 p-3">
                    <BookOpen className="h-4 w-4 text-accent" />
                    <p className="mt-2 text-xs font-semibold text-primary">Syllabus progress</p>
                    <p className="mt-1 text-[11px] leading-4 text-text-secondary">Know what’s done and what’s next.</p>
                  </div>
                  <div className="rounded-xl bg-surface/80 p-3">
                    <CheckCircle2 className="h-4 w-4 text-success" />
                    <p className="mt-2 text-xs font-semibold text-primary">Daily plan</p>
                    <p className="mt-1 text-[11px] leading-4 text-text-secondary">Stay focused on today’s priorities.</p>
                  </div>
                </div>
              </div>
            </section>
          </main>

          <footer className="fix-login__footer flex flex-col items-center justify-between gap-2 border-t border-border/60 py-4 text-center text-xs text-text-muted sm:flex-row sm:text-left">
            <span>© {new Date().getFullYear()} {APP_CONFIG.name}</span>
            <span>{APP_CONFIG.tagline}</span>
          </footer>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative min-h-[100svh] bg-bg ${variant === 'signup' ? 'fix-signup overflow-hidden' : `fix-auth-standard ${variant === 'forgot' ? 'fix-forget-pass' : 'fix-sign-in'} flex flex-col justify-between px-3 py-5 sm:px-6 sm:py-8 lg:px-8`}`}>
      {variant === 'signup' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute -left-36 -top-32 h-96 w-96 rounded-full bg-accent/5 blur-3xl" />
          <div className="absolute -bottom-36 -right-36 h-96 w-96 rounded-full bg-accent/5 blur-3xl" />
        </div>
      )}
      {/* Top Brand Link — standard auth pages only */}
      {variant !== 'signup' && (
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3">
          <Link
            to={ROUTES.LANDING}
            className="inline-flex min-w-0 items-center gap-2.5 text-primary transition-opacity hover:opacity-90"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft ring-1 ring-accent/10">
              <img src="/branding/studora-symbol.svg" alt="STUDORA logo" className="h-7 w-7 object-contain" />
            </span>
            <div>
              <span className="font-display text-base font-bold tracking-tight">
                {APP_CONFIG.name}
              </span>
              <p className="text-[11px] text-text-muted">{APP_CONFIG.tagline}</p>
            </div>
          </Link>
          {variant === 'forgot' && (
            <Link to={ROUTES.LOGIN} className="shrink-0 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-medium text-accent sm:px-3 sm:text-sm">
              <span className="hidden sm:inline text-text-secondary">Remember your password? </span><span className="font-semibold">Sign in</span>
            </Link>
          )}
        </div>
      )}

      {variant === 'signup' && (
        <div className="fix-signup__inner relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <Link to={ROUTES.LANDING} className="inline-flex min-w-0 items-center gap-2.5 text-primary transition-opacity hover:opacity-90">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft ring-1 ring-accent/10">
                <img src="/branding/studora-symbol.svg" alt="STUDORA logo" className="h-7 w-7 object-contain" />
              </span>
              <span>
                <span className="block font-display text-base font-bold tracking-tight">{APP_CONFIG.name}</span>
                <span className="block text-[11px] text-text-muted">{APP_CONFIG.tagline}</span>
              </span>
            </Link>
            <Link to={ROUTES.LOGIN} className="rounded-lg px-3 py-2 text-sm font-medium text-text-secondary transition hover:bg-surface hover:text-primary">
              Already have an account? <span className="font-semibold text-accent">Sign in</span>
            </Link>
          </div>

          <div className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(420px,500px)] lg:gap-16 lg:py-12">
            <section className="hidden lg:block">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-accent/15 bg-accent-soft/60 px-3 py-1.5 text-xs font-semibold text-accent">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Your semester, organized
                </div>
                <h2 className="mt-6 font-display text-4xl font-bold leading-[1.12] tracking-tight text-primary xl:text-5xl">
                  Turn scattered study tasks into a <span className="text-accent">clear plan.</span>
                </h2>
                <p className="mt-5 max-w-lg text-base leading-7 text-text-secondary">
                  Bring your subjects, syllabus, exams, and study sessions into one workspace designed to help you stay on track.
                </p>
                <div className="mt-8 space-y-4">
                  {[
                    ['01', 'Know what to study next', 'Plan your subjects and syllabus without the guesswork.'],
                    ['02', 'Keep progress visible', 'Track topics, tasks, and exam readiness as you go.'],
                    ['03', 'Build a steady routine', 'Turn focused study sessions into consistent progress.'],
                  ].map(([number, heading, detail]) => (
                    <div key={number} className="flex gap-4 rounded-2xl border border-border/70 bg-surface/70 p-4 shadow-sm">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-xs font-bold text-accent">{number}</span>
                      <div>
                        <h3 className="text-sm font-semibold text-primary">{heading}</h3>
                        <p className="mt-1 text-sm leading-5 text-text-secondary">{detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="mx-auto w-full max-w-lg">
              <div className="mb-5 lg:hidden">
                <h1 className="font-display text-2xl font-bold tracking-tight text-primary">{title}</h1>
                {subtitle && <p className="mt-2 text-sm text-text-secondary">{subtitle}</p>}
              </div>
              <Card className="border-border/80 bg-surface p-5 shadow-lg shadow-primary/5 sm:p-7 lg:p-8">
                <div className="mb-6 hidden space-y-1.5 lg:block">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-primary">{title}</h1>
                  {subtitle && <p className="text-sm text-text-secondary">{subtitle}</p>}
                </div>
                {children}
              </Card>
              {footer && <div className="mt-5 text-center text-sm text-text-secondary">{footer}</div>}
            </section>
          </div>
          <div className="mt-6 pb-3 text-center text-xs leading-5 text-text-muted sm:mt-0">© {new Date().getFullYear()} {APP_CONFIG.name} · {APP_CONFIG.tagline}</div>
        </div>
      )}

      {variant !== 'signup' && (
        <>
      {/* Centered Auth Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className={`fix-auth-card mx-auto my-5 w-full max-w-md space-y-4 sm:my-8 sm:space-y-5 ${variant === 'forgot' ? 'fix-forget-pass__content' : 'fix-sign-in__content'}`}
      >
        {!isConfigured && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-warning-border bg-warning-soft p-3.5 text-xs text-text"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div className="space-y-1">
              <p className="font-semibold text-primary">
                Supabase environment variables required
              </p>
              <p className="leading-relaxed text-text-secondary">
                Copy <code className="font-mono">.env.example</code> to{' '}
                <code className="font-mono">.env</code>, add{' '}
                <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>, and run{' '}
                <code className="font-mono">supabase/schema.sql</code> in your
                Supabase SQL Editor.
              </p>
            </div>
          </div>
        )}

        <Card className="p-6 sm:p-8">
          <div className="mb-6 space-y-1.5">
            <h1 className="font-display text-xl font-bold tracking-tight text-primary sm:text-2xl">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-text-secondary">{subtitle}</p>
            )}
          </div>

          {children}
        </Card>

        {footer && (
          <div className="text-center text-sm text-text-secondary">
            {footer}
          </div>
        )}
      </motion.div>

      {/* Bottom Legal / Tagline */}
      <div className="mx-auto w-full max-w-md text-center text-xs text-text-muted">
        &copy; {new Date().getFullYear()} {APP_CONFIG.name} · {APP_CONFIG.tagline}
      </div>
        </>
      )}
    </div>
  );
}
