import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Compass,
  Flame,
  GraduationCap,
  Layers3,
  ListChecks,
  ShieldAlert,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import { Badge, Button, Card } from '@/components/common';
import { ProductPreview } from '@/components/landing/ProductPreview';
import { useAuth } from '@/hooks/useAuth';
import { PublicLayout } from '@/layouts/PublicLayout';
import { ROUTES } from '@/lib/constants';

const STUDENT_PROBLEMS = [
  {
    title: 'Time feels unplanned',
    description: 'Study hours disappear without a clear idea of what each subject needs.',
    icon: Clock3,
  },
  {
    title: 'Starting feels difficult',
    description: 'Broad goals make it easy to postpone the first small, meaningful step.',
    icon: ShieldAlert,
  },
  {
    title: 'Syllabus gets left behind',
    description: 'Without visible progress, unfinished units can quietly become last-minute pressure.',
    icon: Layers3,
  },
  {
    title: 'Exams overlap',
    description: 'Multiple deadlines and difficult subjects can turn preparation into panic.',
    icon: AlertCircle,
  },
  {
    title: 'Backlogs keep growing',
    description: 'Missed sessions pile up when there is no practical way to get back on track.',
    icon: Flame,
  },
];

const SOLUTION_POINTS = [
  {
    title: 'Know what matters next',
    description: 'Prioritize work using exam dates, subject difficulty, and unfinished syllabus—so your next step is clear.',
  },
  {
    title: 'See your syllabus in small steps',
    description: 'Track units and topics through simple statuses, from Not Started to Completed and Needs Revision.',
  },
  {
    title: 'Build a study rhythm',
    description: 'Plan focused sessions, use the Pomodoro timer, and let completed study time build your history.',
  },
];

const FEATURES = [
  {
    title: 'Smart Study Planner',
    description: 'Build a daily or weekly plan, connect sessions to subjects, and adjust when plans change.',
    icon: CalendarDays,
  },
  {
    title: 'Syllabus Tracker',
    description: 'Break subjects into units and topics. See progress and keep revision visible.',
    icon: ListChecks,
  },
  {
    title: 'Exam Countdown',
    description: 'Keep upcoming exams in view, monitor readiness, and spot risk early.',
    icon: GraduationCap,
  },
  {
    title: 'Study Analytics',
    description: 'Understand your weekly hours, subject distribution, and consistency at a glance.',
    icon: BarChart3,
  },
  {
    title: 'Focus Timer',
    description: 'Use focused sprints and breaks while your completed sessions are saved to history.',
    icon: Timer,
  },
  {
    title: 'Progress & Priorities',
    description: 'Track goals, streaks, tasks, and the subjects that need your attention most.',
    icon: Target,
  },
];

const HOW_IT_WORKS_STEPS = [
  { step: '01', title: 'Add subjects', description: 'Create your semester courses and set difficulty or goals.', icon: BookOpen },
  { step: '02', title: 'Map your syllabus', description: 'Add units, topics, and upcoming exam dates.', icon: ListChecks },
  { step: '03', title: 'Plan your week', description: 'Set study targets and schedule manageable sessions.', icon: Compass },
  { step: '04', title: 'Study & track', description: 'Complete topics, focus sessions, and tasks as you go.', icon: BarChart3 },
  { step: '05', title: 'Stay prepared', description: 'Review progress and make adjustments before exam day.', icon: CheckCircle2 },
];

const reveal = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0 },
};

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const primaryCtaRoute = isAuthenticated ? ROUTES.DASHBOARD : ROUTES.SIGNUP;
  const ctaLabel = isAuthenticated ? 'Open your workspace' : 'Start free';

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_75%_15%,rgba(99,102,241,0.10),transparent_34%)]" />
        <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={reveal}
            transition={{ duration: 0.45 }}
            className="lg:col-span-5"
          >
            <Badge variant="accent" dot>Academic productivity, made clearer</Badge>
            <h1 className="mt-5 max-w-xl font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-primary sm:text-5xl lg:text-[3.65rem]">
              Your semester.
              <span className="mt-1 block text-accent">A plan that works.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-text-secondary sm:text-lg">
              Turn syllabus, exams, and study hours into one clear plan—so you know what to do today and feel prepared for what comes next.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to={primaryCtaRoute} className="w-full sm:w-auto">
                <Button variant="accent" size="lg" rightIcon={ArrowRight} className="w-full sm:w-auto">
                  {ctaLabel}
                </Button>
              </Link>
              <a href="#features" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">Explore the platform</Button>
              </a>
            </div>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-text-secondary">
              {['Syllabus visibility', 'Exam-aware priorities', 'Built-in focus timer'].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-success" /> {item}
                </span>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-7"
          >
            <ProductPreview />
            <p className="mt-3 text-center text-xs text-text-muted">A preview of your study command center</p>
          </motion.div>
        </div>
      </section>

      {/* Student challenges */}
      <section id="problems" className="relative overflow-hidden bg-bg-subtle py-14 sm:py-16 lg:py-20">
        <div className="pointer-events-none absolute -left-24 top-16 h-64 w-64 rounded-full bg-accent/5 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="accent">The real challenge</Badge>
            <h2 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight text-primary sm:text-3xl lg:text-[2.15rem]">
              Your semester shouldn’t feel scattered.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-text-secondary sm:text-base sm:leading-7">
              Deadlines, notes, and syllabus progress can be hard to keep up with when they live in different places.
              These small challenges can add up—and they don’t have to.
            </p>
          </div>

          <div className="mx-auto mt-8 flex max-w-6xl flex-wrap justify-center gap-3 sm:mt-10 sm:gap-4">
            {STUDENT_PROBLEMS.map((problem, index) => {
              const Icon = problem.icon;
              return (
                <motion.div
                  key={problem.title}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.15 }}
                  variants={reveal}
                  transition={{ duration: 0.3, delay: index * 0.04 }}
                  className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.75rem)]"
                >
                  <Card className="group relative h-full overflow-hidden border-border/70 bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/25 hover:shadow-md sm:p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-danger transition-transform duration-200 group-hover:scale-105">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="font-display text-sm font-semibold leading-5 text-primary sm:text-base">{problem.title}</h3>
                    </div>
                    <p className="mt-3 text-xs leading-5 text-text-secondary sm:text-sm sm:leading-6">{problem.description}</p>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-center gap-2 text-center">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            <p className="text-xs font-medium text-text-secondary sm:text-sm">You don’t need to do everything today—just know what comes next.</p>
          </div>
        </div>
      </section>

      {/* Approach */}
      <section id="solution" className="border-y border-border bg-surface py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">The STUDORA approach</p>
            <h2 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight text-primary sm:text-3xl">
              Make your next study step obvious.
            </h2>
            <p className="mt-4 text-sm leading-6 text-text-secondary sm:text-base">
              Bring your subjects, syllabus, deadlines, and study sessions together. Spend less time deciding—and more time making steady progress.
            </p>
            <Link to={primaryCtaRoute} className="mt-6 inline-flex">
              <Button variant="primary" rightIcon={ArrowRight}>{isAuthenticated ? 'Go to your workspace' : 'Start your semester plan'}</Button>
            </Link>
          </div>
          <div className="space-y-3 lg:col-span-7">
            {SOLUTION_POINTS.map((point, index) => (
              <motion.div key={point.title} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} variants={reveal} transition={{ duration: 0.3, delay: index * 0.05 }}>
                <Card padding="compact" className="flex items-start gap-4 border-border/80">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-primary sm:text-base">{point.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-text-secondary">{point.description}</p>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="overflow-hidden border-y border-border bg-bg-subtle py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Built for your semester</p>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-primary sm:text-3xl">
                A clear system for every part of studying.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-6 text-text-secondary sm:text-base">
                Keep planning, syllabus progress, exam prep, and focus together—without juggling multiple tools.
              </p>
            </div>
            <a href="#how-it-works" className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-accent transition-colors hover:text-primary">
              See how it works <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
            {/* Feature 1 */}
            <motion.article
              initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }}
              variants={reveal} transition={{ duration: 0.3 }}
              className="group relative overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-accent/30 hover:shadow-md sm:p-6 lg:col-span-7"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <Badge variant="accent">Plan your week</Badge>
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-primary">Smart Study Planner</h3>
              <p className="mt-2 max-w-md text-sm leading-6 text-text-secondary">
                Turn study goals into manageable sessions. Plan ahead, link sessions to subjects, and reschedule when life happens.
              </p>
              <div className="mt-5 rounded-xl border border-border bg-bg-subtle p-3 sm:p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-primary">This week</span>
                  <span className="text-[11px] font-medium text-text-muted">12 planned sessions</span>
                </div>
                <div className="mt-3 grid grid-cols-7 gap-1.5">
                  {[
                    ['M', '3', true], ['T', '4', false], ['W', '5', true], ['T', '6', false],
                    ['F', '7', true], ['S', '8', false], ['S', '9', false],
                  ].map(([day, date, active]) => (
                    <div key={`${day}${date}`} className={`rounded-lg border p-1.5 text-center sm:p-2 ${active ? 'border-accent/25 bg-accent-soft' : 'border-border bg-surface'}`}>
                      <span className="block text-[9px] text-text-muted sm:text-[10px]">{day}</span>
                      <span className={`mt-1 block text-xs font-semibold ${active ? 'text-accent' : 'text-primary'}`}>{date}</span>
                      <span className={`mx-auto mt-1 block h-1 w-1 rounded-full ${active ? 'bg-accent' : 'bg-transparent'}`} />
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-md bg-surface px-2 py-1 text-[10px] text-text-secondary">Machine Learning · 45 min</span>
                  <span className="rounded-md bg-surface px-2 py-1 text-[10px] text-text-secondary">Operating Systems · 30 min</span>
                </div>
              </div>
            </motion.article>

            {/* Feature 2 */}
            <motion.article
              initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }}
              variants={reveal} transition={{ duration: 0.3, delay: 0.04 }}
              className="group relative overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-accent/30 hover:shadow-md sm:p-6 lg:col-span-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <ListChecks className="h-5 w-5" />
                </div>
                <Badge variant="success">Track every topic</Badge>
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-primary">Syllabus Tracker</h3>
              <p className="mt-2 text-sm leading-6 text-text-secondary">
                Break a large syllabus into units and topics. Know what’s complete, what needs revision, and what to start next.
              </p>
              <div className="mt-5 space-y-3 rounded-xl border border-border bg-bg-subtle p-3.5 sm:p-4">
                {[
                  ['Unit 1 · Foundations', 100, 'Complete'],
                  ['Unit 2 · Core concepts', 68, 'In progress'],
                  ['Unit 3 · Applications', 0, 'Not started'],
                ].map(([label, progress, status]) => (
                  <div key={label}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-medium text-primary">{label}</span>
                      <span className="shrink-0 text-[10px] text-text-muted">{status}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-border">
                      <div className={`h-full rounded-full ${progress === 100 ? 'bg-success' : 'bg-accent'}`} style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </motion.article>

            {/* Feature 3 */}
            <motion.article
              initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }}
              variants={reveal} transition={{ duration: 0.3, delay: 0.08 }}
              className="group rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-accent/30 hover:shadow-md sm:p-6 lg:col-span-4"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
                <GraduationCap className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-primary">Exam Countdown</h3>
              <p className="mt-2 text-sm leading-6 text-text-secondary">Keep important dates visible and spot subjects that need attention before it’s too late.</p>
              <div className="mt-4 flex items-center justify-between rounded-xl border border-border bg-bg-subtle p-3">
                <div>
                  <span className="block text-[10px] text-text-muted">Machine Learning</span>
                  <span className="mt-1 block text-sm font-semibold text-primary">Exam approaching</span>
                </div>
                <div className="rounded-lg bg-danger-soft px-2.5 py-1.5 text-center">
                  <span className="block text-lg font-bold leading-none text-danger">04</span>
                  <span className="mt-1 block text-[9px] font-semibold uppercase text-danger">days</span>
                </div>
              </div>
            </motion.article>

            {/* Feature 4 */}
            <motion.article
              initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }}
              variants={reveal} transition={{ duration: 0.3, delay: 0.12 }}
              className="group rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-accent/30 hover:shadow-md sm:p-6 lg:col-span-4"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-primary">Study Analytics</h3>
              <p className="mt-2 text-sm leading-6 text-text-secondary">See study hours, subject balance, and consistency trends—without digging through records.</p>
              <div className="mt-4 flex h-20 items-end gap-2 rounded-xl border border-border bg-bg-subtle px-3 py-3">
                {[35, 58, 42, 76, 64, 90, 55].map((height, index) => (
                  <div key={index} className="flex flex-1 items-end">
                    <div className={`w-full rounded-t-sm ${index === 5 ? 'bg-accent' : 'bg-accent/35'}`} style={{ height: `${height}%` }} />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[10px] text-text-muted"><span>Mon</span><span>Sun</span></div>
            </motion.article>

            {/* Feature 5 */}
            <motion.article
              initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }}
              variants={reveal} transition={{ duration: 0.3, delay: 0.16 }}
              className="group rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-accent/30 hover:shadow-md sm:p-6 lg:col-span-4"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Timer className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-primary">Focus Timer</h3>
              <p className="mt-2 text-sm leading-6 text-text-secondary">Focus in short, intentional sprints. Take breaks and save completed sessions to your study history.</p>
              <div className="mt-4 flex items-center justify-between rounded-xl border border-border bg-bg-subtle p-3">
                <div>
                  <span className="block text-[10px] text-text-muted">Focus session</span>
                  <span className="mt-1 block font-mono text-xl font-semibold tracking-tight text-primary">25:00</span>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-4 border-accent/20 border-t-accent">
                  <span className="text-[9px] font-semibold text-accent">Ready</span>
                </div>
              </div>
            </motion.article>

            {/* Feature 6 */}
            <motion.article
              initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }}
              variants={reveal} transition={{ duration: 0.3, delay: 0.2 }}
              className="group rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-accent/30 hover:shadow-md sm:p-6 lg:col-span-12"
            >
              <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                    <Target className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-primary">Goals, tasks & priorities</h3>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-text-secondary">Keep small tasks connected to bigger semester goals. Make progress visible and quickly identify what deserves your attention today.</p>
                </div>
                <div className="sm:col-span-5">
                  <div className="space-y-2 rounded-xl border border-border bg-bg-subtle p-3">
                    {[
                      ['Revise Unit 2 notes', 'Machine Learning', true],
                      ['Finish SQL practice', 'Database Systems', false],
                      ['Review tomorrow’s plan', 'Personal goal', false],
                    ].map(([task, subject, done]) => (
                      <div key={task} className="flex items-center gap-2 rounded-lg border border-border bg-surface p-2.5">
                        <CheckCircle2 className={`h-4 w-4 shrink-0 ${done ? 'text-success' : 'text-text-muted'}`} />
                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-xs font-medium ${done ? 'text-text-muted line-through' : 'text-primary'}`}>{task}</p>
                          <p className="mt-0.5 truncate text-[10px] text-text-muted">{subject}</p>
                        </div>
                        <span className="rounded-md bg-accent-soft px-2 py-1 text-[9px] font-semibold text-accent">{done ? 'Done' : 'Today'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.article>
          </div>
        </div>
      </section>
      {/* Workflow */}
      <section id="how-it-works" className="relative overflow-hidden border-t border-border bg-bg-subtle py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="accent">Your semester, step by step</Badge>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-primary sm:text-4xl">
              From setup to steady progress
            </h2>
            <p className="mt-4 text-sm leading-7 text-text-secondary sm:text-base">
              Set up your semester once. Then follow a simple routine that keeps your progress moving.
            </p>
          </div>

          <div className="relative mt-10 lg:mt-14">
            <div className="absolute left-[8%] right-[8%] top-7 hidden h-px bg-border-strong lg:block" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-3">
              {HOW_IT_WORKS_STEPS.map((item, index) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.step}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, amount: 0.15 }}
                    variants={reveal}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="relative"
                  >
                    <Card className="h-full border-border/80 bg-surface p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-md sm:p-5 lg:pt-6">
                      <div className="relative z-10 flex items-center justify-between lg:flex-col lg:items-center lg:gap-3">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/20 bg-surface text-accent shadow-sm">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[10px] font-bold tracking-wider text-accent">STEP {item.step}</span>
                      </div>
                      <div className="mt-4 lg:text-center">
                        <h3 className="font-display text-sm font-semibold text-primary sm:text-base">{item.title}</h3>
                        <p className="mt-2 text-xs leading-5 text-text-secondary sm:text-sm sm:leading-6">{item.description}</p>
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </div>
          <div className="mt-8 flex justify-center">
            <Link to={primaryCtaRoute}>
              <Button variant="outline" rightIcon={ArrowRight}>{isAuthenticated ? 'Continue your plan' : 'Start with your subjects'}</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-primary/10 bg-primary px-6 py-12 text-center text-text-inverse shadow-lg sm:px-12 sm:py-14">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(99,102,241,0.4),transparent_55%)]" />
            <div className="relative">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-indigo-200">
                <Sparkles className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-2xl font-bold tracking-tight sm:text-3xl">Make this semester feel manageable.</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
                Start with your subjects. Build a plan. Keep your progress visible—one study session at a time.
              </p>
              <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link to={primaryCtaRoute} className="w-full sm:w-auto">
                  <Button variant="accent" size="lg" rightIcon={ArrowRight} className="w-full sm:w-auto">{isAuthenticated ? 'Open Dashboard' : 'Create your free account'}</Button>
                </Link>
                <a href="#features" className="w-full sm:w-auto">
                  <Button variant="outline" size="lg" className="w-full border-slate-600 bg-transparent text-text-inverse hover:bg-primary-hover">See what’s included</Button>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
