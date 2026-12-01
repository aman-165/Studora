import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { cn } from '@/utils/cn';

export function EmptyState({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description,
  actionLabel,
  onAction,
  className,
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface px-6 py-10 text-center',
        className
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-bg-subtle text-text-muted">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-3.5 font-display text-sm font-semibold text-primary sm:text-base">
        {title}
      </h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-text-secondary sm:text-sm">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <Button variant="accent" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this section right now. Please try again.',
  retryLabel = 'Try again',
  onRetry,
  className,
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-danger-border bg-danger-soft/50 px-6 py-10 text-center',
        className
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger-soft text-danger">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="mt-3.5 font-display text-sm font-semibold text-primary sm:text-base">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-text-secondary sm:text-sm">
        {description}
      </p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          leftIcon={RefreshCw}
          onClick={onRetry}
          className="mt-4"
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
