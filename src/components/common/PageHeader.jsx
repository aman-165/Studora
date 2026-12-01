import { cn } from '@/utils/cn';

/**
 * Clean page-level header for multi-action toolbars so the global Topbar remains uncluttered.
 */
export function PageHeader({ title, description, actions, badge, className }) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg font-bold tracking-tight text-primary sm:text-xl">
            {title}
          </h2>
          {badge}
        </div>
        {description && (
          <p className="text-xs leading-relaxed text-text-secondary sm:text-sm">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}
