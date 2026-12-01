import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';

const BAR_COLORS = {
  accent: 'bg-accent',
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

const TRACK_SIZES = {
  sm: 'h-1.5',
  md: 'h-2',
  lg: 'h-2.5',
};

export function ProgressBar({
  value = 0,
  max = 100,
  variant = 'accent',
  size = 'md',
  label,
  showPercentage = false,
  customColor,
  className,
}) {
  const safeMax = max > 0 ? max : 100;
  const percentage = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));

  return (
    <div className={cn('space-y-1.5', className)}>
      {(label || showPercentage) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label && (
            <span className="truncate font-medium text-text-secondary">{label}</span>
          )}
          {showPercentage && (
            <span className="tabular-nums font-semibold text-primary">
              {percentage}%
            </span>
          )}
        </div>
      )}

      <div
        role="progressbar"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || 'Progress'}
        className={cn(
          'w-full overflow-hidden rounded-full bg-bg-subtle',
          TRACK_SIZES[size] || TRACK_SIZES.md
        )}
      >
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          style={customColor ? { backgroundColor: customColor } : undefined}
          className={cn(
            'h-full rounded-full',
            !customColor && (BAR_COLORS[variant] || BAR_COLORS.accent)
          )}
        />
      </div>
    </div>
  );
}
