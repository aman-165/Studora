import { cn } from '@/utils/cn';

export function Card({
  children,
  className,
  interactive = false,
  padding = 'default',
  ...props
}) {
  const paddingClass =
    padding === 'none' ? '' : padding === 'compact' ? 'p-4' : 'p-5 sm:p-6';

  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-surface shadow-xs',
        interactive &&
          'transition-all duration-150 hover:border-border-strong hover:shadow-sm',
        paddingClass,
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className, action }) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 pb-4',
        className
      )}
    >
      <div className="min-w-0 space-y-1">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardTitle({ children, className }) {
  return (
    <h3
      className={cn(
        'font-display text-base font-semibold tracking-tight text-primary',
        className
      )}
    >
      {children}
    </h3>
  );
}

export function CardDescription({ children, className }) {
  return (
    <p className={cn('text-xs leading-relaxed text-text-secondary sm:text-sm', className)}>
      {children}
    </p>
  );
}

export function CardContent({ children, className }) {
  return <div className={cn(className)}>{children}</div>;
}

export function CardFooter({ children, className }) {
  return (
    <div
      className={cn(
        'mt-4 flex items-center justify-between gap-3 border-t border-border pt-4',
        className
      )}
    >
      {children}
    </div>
  );
}
