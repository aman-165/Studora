import { motion } from 'framer-motion';
import { Card } from '@/components/common';
import { cn } from '@/utils/cn';

const TONE_CLASSES = {
  primary: 'bg-bg-subtle text-primary',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};

const INDICATOR_CLASSES = {
  primary: 'bg-primary',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'accent',
  progress,
  index = 0,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: index * 0.04 }}
    >
      <Card padding="compact" className="h-full border-border/80 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-border hover:shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="truncate text-[11px] font-semibold tracking-wide text-text-muted">
              {label}
            </p>
            <p className="tabular-nums font-display text-2xl font-bold tracking-tight text-primary sm:text-[1.75rem]">
              {value}
            </p>
          </div>

          {Icon && (
            <div
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                TONE_CLASSES[tone] || TONE_CLASSES.accent
              )}
            >
              <Icon className="h-4.5 w-4.5" />
            </div>
          )}
        </div>

        <div className="mt-3 space-y-2">
          {typeof progress === 'number' ? (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-subtle">
              <div
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  INDICATOR_CLASSES[tone] || INDICATOR_CLASSES.accent
                )}
              />
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  INDICATOR_CLASSES[tone] || INDICATOR_CLASSES.accent
                )}
              />
              <span className="truncate text-xs text-text-secondary">
                {subtext}
              </span>
            </div>
          )}

          {typeof progress === 'number' && subtext && (
            <p className="truncate text-xs text-text-secondary">{subtext}</p>
          )}
        </div>
      </Card>
    </motion.div>
  );
}
