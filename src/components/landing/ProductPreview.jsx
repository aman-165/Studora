import { AlertTriangle, CalendarClock, CheckCircle2, Clock3, Flame } from 'lucide-react';
import { Badge, ProgressBar } from '@/components/common';

const SUBJECTS = [
  { name: 'Machine Learning', progress: 35, exam: '4 days', variant: 'danger' },
  { name: 'Operating Systems', progress: 72, exam: '12 days', variant: 'accent' },
  { name: 'Database Systems', progress: 91, exam: '19 days', variant: 'success' },
];

const TASKS = [
  { title: 'Revise Unit 3: SVM', subject: 'Machine Learning', duration: '45 min', done: true },
  { title: 'Practice CPU scheduling', subject: 'Operating Systems', duration: '30 min', done: false },
  { title: 'Mock quiz: Normalization', subject: 'Database Systems', duration: '25 min', done: false },
];

export function ProductPreview() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border-strong/70 bg-surface shadow-xl shadow-primary/10">
      <div className="flex items-center justify-between gap-3 border-b border-border bg-bg-subtle/80 px-3.5 py-3 sm:px-4">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
        </div>
        <span className="rounded-md border border-border bg-surface px-2 py-1 text-[10px] font-medium text-text-muted sm:text-xs">
          Your study dashboard
        </span>
        <Badge variant="success" size="sm" dot>Today</Badge>
      </div>

      <div className="space-y-3.5 p-3.5 sm:p-5">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-border bg-bg p-2.5 sm:p-3">
            <p className="text-[10px] leading-4 text-text-muted sm:text-xs">Syllabus</p>
            <p className="mt-1 font-display text-lg font-bold text-primary sm:text-2xl">66%</p>
            <p className="text-[10px] font-medium text-success sm:text-xs">+8% this week</p>
          </div>
          <div className="rounded-xl border border-border bg-bg p-2.5 sm:p-3">
            <p className="text-[10px] leading-4 text-text-muted sm:text-xs">Study time</p>
            <p className="mt-1 font-display text-lg font-bold text-primary sm:text-2xl">14.5h</p>
            <p className="text-[10px] font-medium text-accent sm:text-xs">Goal: 18 hours</p>
          </div>
          <div className="rounded-xl border border-border bg-bg p-2.5 sm:p-3">
            <p className="text-[10px] leading-4 text-text-muted sm:text-xs">Streak</p>
            <p className="mt-1 flex items-center gap-1 font-display text-lg font-bold text-primary sm:text-2xl">9 <Flame className="h-4 w-4 text-warning" /></p>
            <p className="text-[10px] font-medium text-text-muted sm:text-xs">days in a row</p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-soft/60 p-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-primary sm:text-sm">Machine Learning needs attention</p>
            <p className="mt-1 text-[11px] leading-4 text-text-secondary sm:text-xs">Exam in 4 days · 65% of syllabus left</p>
          </div>
          <Badge variant="danger" size="sm">Priority</Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-primary">Subject progress</p>
              <CalendarClock className="h-3.5 w-3.5 text-text-muted" />
            </div>
            <div className="space-y-3">
              {SUBJECTS.map((subject) => (
                <div key={subject.name} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium text-primary">{subject.name}</span>
                    <span className="shrink-0 text-text-muted">{subject.exam}</span>
                  </div>
                  <ProgressBar value={subject.progress} variant={subject.variant} size="sm" showPercentage />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-3">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-primary">Today’s plan</p>
              <Clock3 className="h-3.5 w-3.5 text-text-muted" />
            </div>
            <div className="space-y-2">
              {TASKS.map((task) => (
                <div key={task.title} className="flex items-start gap-2 rounded-lg border border-border bg-bg-subtle/60 p-2">
                  <CheckCircle2 className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${task.done ? 'text-success' : 'text-border-strong'}`} />
                  <div className="min-w-0 flex-1">
                    <p className={`text-[11px] font-medium leading-4 ${task.done ? 'text-text-muted line-through' : 'text-primary'}`}>{task.title}</p>
                    <p className="mt-0.5 text-[10px] text-text-muted">{task.subject}</p>
                  </div>
                  <span className="shrink-0 text-[10px] font-medium text-text-secondary">{task.duration}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
