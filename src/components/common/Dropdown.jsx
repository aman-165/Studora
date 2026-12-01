import { cloneElement, isValidElement, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/utils/cn';

export function Dropdown({
  trigger,
  items = [],
  align = 'right',
  header,
  className,
  menuClassName,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus?.();
      }
    };

    window.requestAnimationFrame(() => {
      menuRef.current?.querySelector('[role="menuitem"]:not([disabled])')?.focus();
    });

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn('relative inline-block', className)}>
      {isValidElement(trigger) ? (
        cloneElement(trigger, {
          ref: triggerRef,
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          onClick: (event) => {
            trigger.props.onClick?.(event);
            if (!event.defaultPrevented) setOpen((prev) => !prev);
          },
          onKeyDown: (event) => {
            trigger.props.onKeyDown?.(event);
            if (!event.defaultPrevented && event.key === 'ArrowDown' && !open) {
              event.preventDefault();
              setOpen(true);
            }
          },
        })
      ) : (
        <button
          type="button"
          ref={triggerRef}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="cursor-pointer"
        >
          {trigger}
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            ref={menuRef}
            role="menu"
            className={cn(
              'absolute z-40 mt-2 min-w-52 rounded-xl border border-border bg-surface p-1.5 shadow-lg',
              align === 'left' ? 'left-0' : 'right-0',
              menuClassName
            )}
          >
            {header && (
              <div className="mb-1 border-b border-border px-2.5 py-2">
                {header}
              </div>
            )}
            <div className="space-y-0.5">
              {items.map((item, idx) => {
                if (item.divider) {
                  return (
                    <div
                      key={`divider-${idx}`}
                      className="my-1 border-t border-border"
                    />
                  );
                }

                const Icon = item.icon;
                return (
                  <button
                    key={item.label || idx}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setOpen(false);
                      item.onClick?.();
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                      item.danger
                        ? 'text-danger hover:bg-danger-soft'
                        : 'text-text-secondary hover:bg-bg-subtle hover:text-primary'
                    )}
                  >
                    {Icon && <Icon className="h-4 w-4 shrink-0" />}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
