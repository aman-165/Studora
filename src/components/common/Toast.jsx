import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { cn } from '@/utils/cn';

const VARIANT_CONFIG = {
  success: {
    icon: CheckCircle2,
    containerClass: 'border-success-border bg-surface text-text',
    iconClass: 'text-success bg-success-soft',
  },
  danger: {
    icon: AlertCircle,
    containerClass: 'border-danger-border bg-surface text-text',
    iconClass: 'text-danger bg-danger-soft',
  },
  warning: {
    icon: AlertTriangle,
    containerClass: 'border-warning-border bg-surface text-text',
    iconClass: 'text-warning bg-warning-soft',
  },
  info: {
    icon: Info,
    containerClass: 'border-accent-border bg-surface text-text',
    iconClass: 'text-accent bg-accent-soft',
  },
};

export function ToastContainer({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 sm:top-4 sm:right-4 sm:bottom-auto sm:w-full"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const config = VARIANT_CONFIG[toast.variant] || VARIANT_CONFIG.info;
          const Icon = config.icon;

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              role="status"
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg',
                config.containerClass
              )}
            >
              <div
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                  config.iconClass
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                {toast.title && (
                  <p className="text-sm font-semibold text-primary">
                    {toast.title}
                  </p>
                )}
                {toast.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 text-text-muted transition-colors hover:bg-bg-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
