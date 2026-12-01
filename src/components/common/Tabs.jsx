import { cn } from '@/utils/cn';

/**
 * Accessible horizontal segmented tabs with overflow scrolling on narrow mobile screens.
 */
export function SegmentedTabs({
  tabs = [],
  activeTab,
  onChange,
  ariaLabel = 'Section tabs',
  className,
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-border bg-bg-subtle/70 p-1',
        className
      )}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(tab.id)}
            className={cn(
              'inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all select-none sm:text-sm',
              isActive
                ? 'bg-surface text-brand shadow-xs'
                : 'text-text-secondary hover:text-primary'
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
            <span>{tab.label}</span>
            {tab.count !== undefined && tab.count !== null && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'bg-border/70 text-text-secondary'
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
