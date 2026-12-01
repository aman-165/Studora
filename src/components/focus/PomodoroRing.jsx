import { cn } from '@/utils/cn';

export function PomodoroRing({
  secondsRemaining,
  totalSeconds,
  modeLabel,
  accentColor = '#2563EB',
  isRunning = false,
}) {
  const size = 260;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const progress =
    totalSeconds > 0
      ? Math.min(1, Math.max(0, (totalSeconds - secondsRemaining) / totalSeconds))
      : 0;
  const dashOffset = circumference * (1 - progress);

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const timeText = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(
    2,
    '0'
  )}`;

  return (
    <div className="relative mx-auto flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={accentColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-500 ease-linear"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={cn(
            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider',
            isRunning
              ? 'bg-accent-soft text-accent'
              : 'bg-bg-subtle text-text-secondary'
          )}
        >
          {modeLabel}
        </span>

        <span className="mt-2 tabular-nums font-display text-5xl font-bold tracking-tight text-primary sm:text-6xl">
          {timeText}
        </span>

        <span className="mt-1.5 text-xs text-text-muted">
          {isRunning ? 'Session in progress' : 'Ready when you are'}
        </span>
      </div>
    </div>
  );
}
