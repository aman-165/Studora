import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Mail, Menu, X } from 'lucide-react';
import { Button } from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { APP_CONFIG, ROUTES } from '@/lib/constants';

const logo = '/branding/studora-symbol.svg';

const NAV_LINKS = [
  { label: 'Why STUDORA', href: '#problems' },
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
];

export function PublicLayout({ children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    document.title = `${APP_CONFIG.name} — ${APP_CONFIG.tagline}`;
  }, []);

  const closeMenu = () => setMobileMenuOpen(false);
  const mainActionRoute = isAuthenticated ? ROUTES.DASHBOARD : ROUTES.SIGNUP;
  const mainActionLabel = isAuthenticated ? 'Open workspace' : 'Get started';

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-bg text-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 'focus:z-[60]' focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-text-inverse focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Premium public navbar */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-surface/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-[68px] items-center justify-between gap-4 sm:h-[76px]">
            {/* Brand */}
            <Link
              to={ROUTES.LANDING}
              onClick={closeMenu}
              className="group flex min-w-0 shrink-0 items-center gap-3"
              aria-label={`${APP_CONFIG.name} home`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center transition duration-200 group-hover:-translate-y-0.5 sm:h-12 sm:w-12">
                <img src={logo} alt="" className="h-10 w-10 object-contain sm:h-11 sm:w-11" />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-base font-extrabold leading-tight tracking-tight text-primary sm:text-lg">
                  {APP_CONFIG.name}
                </span>
                <span className="hidden text-xs leading-tight text-text-muted sm:block">
                  {APP_CONFIG.tagline}
                </span>
              </span>
            </Link>

            {/* Desktop navigation */}
            <nav aria-label="Main navigation" className="hidden md:flex items-center rounded-full border border-border/70 bg-bg-subtle/70 p-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="rounded-full px-4 py-2 text-sm font-medium text-text-secondary transition duration-200 hover:bg-surface hover:text-primary hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            {/* Desktop actions */}
            <div className="hidden shrink-0 items-center gap-2.5 md:flex">
              {isAuthenticated ? (
                <Link to={ROUTES.DASHBOARD}>
                  <Button variant="accent" size="md" rightIcon={ArrowRight}>
                    Workspace
                  </Button>
                </Link>
              ) : (
                <>
                  <Link
                    to={ROUTES.LOGIN}
                    className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-text-secondary transition hover:bg-bg-subtle hover:text-primary"
                  >
                    Sign in
                  </Link>
                  <Link to={ROUTES.SIGNUP}>
                    <Button variant="accent" size="md" rightIcon={ArrowRight}>
                      Get started
                    </Button>
                  </Link>
                </>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-primary transition hover:bg-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        <AnimatePresence initial={false}>
          {mobileMenuOpen && (
            <motion.div
              id="mobile-navigation"
              initial={{ opacity: 0, height: 0, y: -6 }}
              animate={{ opacity: 1, height: 'auto', y: 0 }}
              exit={{ opacity: 0, height: 0, y: -6 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="overflow-hidden border-t border-border/70 bg-surface md:hidden"
            >
              <nav aria-label="Mobile navigation" className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
                <div className="space-y-1">
                  {NAV_LINKS.map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={closeMenu}
                      className="flex min-h-11 items-center rounded-xl px-3.5 text-sm font-medium text-text-secondary transition hover:bg-bg-subtle hover:text-primary"
                    >
                      {link.label}
                    </a>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
                  {isAuthenticated ? (
                    <Link to={ROUTES.DASHBOARD} onClick={closeMenu} className="col-span-2">
                      <Button variant="accent" fullWidth rightIcon={ArrowRight}>
                        Open workspace
                      </Button>
                    </Link>
                  ) : (
                    <>
                      <Link to={ROUTES.LOGIN} onClick={closeMenu}>
                        <Button variant="outline" fullWidth>Sign in</Button>
                      </Link>
                      <Link to={ROUTES.SIGNUP} onClick={closeMenu}>
                        <Button variant="accent" fullWidth rightIcon={ArrowRight}>Get started</Button>
                      </Link>
                    </>
                  )}
                </div>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>

      {/* Footer */}
      <footer id="contact" className="relative overflow-hidden border-t border-border bg-surface">
        <div className="pointer-events-none absolute -right-24 top-0 h-64 w-64 rounded-full bg-accent/5 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* CTA banner */}
          <div className="my-8 flex flex-col gap-5 rounded-2xl border border-accent/10 bg-bg-subtle p-5 sm:my-10 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Start with a clear plan
              </span>
              <h2 className="mt-2 font-display text-xl font-bold tracking-tight text-primary sm:text-2xl">
                Make your next study session count.
              </h2>
              <p className="mt-2 text-sm leading-6 text-text-secondary">
                Organize your semester and focus on the next step—not everything at once.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
              <Link
                to={mainActionRoute}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                {isAuthenticated ? 'Open workspace' : 'Get started free'} <ArrowRight className="h-4 w-4" />
              </Link>
              {!isAuthenticated && (
                <Link
                  to={ROUTES.LOGIN}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium text-primary transition hover:bg-bg-subtle"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>

          {/* Main footer content */}
          <div className="grid grid-cols-1 gap-8 pb-8 pt-2 sm:grid-cols-2 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-4">
              <Link to={ROUTES.LANDING} className="group inline-flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center transition group-hover:-translate-y-0.5">
                  <img src={logo} alt="" className="h-10 w-10 object-contain" />
                </span>
                <span>
                  <span className="block font-display text-base font-extrabold tracking-tight text-primary">{APP_CONFIG.name}</span>
                  <span className="block text-xs text-text-muted">{APP_CONFIG.tagline}</span>
                </span>
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-6 text-text-secondary">
                Your academic workspace to plan, track, and prepare—one focused step at a time.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-6 sm:col-span-1 lg:col-span-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-primary">Explore</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-text-secondary">
                  <li><a href="#problems" className="inline-flex py-1 transition-colors hover:text-accent">Why STUDORA</a></li>
                  <li><a href="#solution" className="inline-flex py-1 transition-colors hover:text-accent">Our approach</a></li>
                  <li><a href="#features" className="inline-flex py-1 transition-colors hover:text-accent">Features</a></li>
                  <li><a href="#how-it-works" className="inline-flex py-1 transition-colors hover:text-accent">How it works</a></li>
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-primary">Workspace</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-text-secondary">
                  <li><a href="#features" className="inline-flex py-1 transition-colors hover:text-accent">Study planner</a></li>
                  <li><a href="#features" className="inline-flex py-1 transition-colors hover:text-accent">Syllabus tracker</a></li>
                  <li><a href="#features" className="inline-flex py-1 transition-colors hover:text-accent">Exam countdown</a></li>
                  <li><a href="#features" className="inline-flex py-1 transition-colors hover:text-accent">Focus & analytics</a></li>
                </ul>
              </div>
            </div>

            <div className="lg:col-span-4">
              <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-primary">Feedback & support</h3>
              <p className="mt-4 max-w-sm text-sm leading-6 text-text-secondary">
                Have an idea or feedback? We’d love to hear how STUDORA can be better.
              </p>
              <a
                href="mailto:studora.new@gmail.com"
                className="mt-3 inline-flex max-w-full items-center gap-2 rounded-xl border border-border bg-bg-subtle px-3.5 py-3 text-sm font-medium text-primary transition hover:border-accent/30 hover:bg-accent-soft"
              >
                <Mail className="h-4 w-4 shrink-0 text-accent" />
                <span className="break-all">studora.new@gmail.com</span>
              </a>
            </div>
          </div>

          {/* Bottom bar with creator credit */}
          <div className="flex flex-col gap-3 border-t border-border py-5 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} {APP_CONFIG.name}. All rights reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
              <span>Built for focused semester execution.</span>
              <span className="hidden text-border sm:inline" aria-hidden="true">|</span>
              <span className="font-medium text-text-secondary">Created by <span className="font-bold text-primary">NONE</span></span>
              <a href="#main-content" className="inline-flex items-center gap-1 font-semibold text-text-secondary transition-colors hover:text-accent">
                Back to top <span aria-hidden="true">↑</span>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
