import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { ROUTES } from '@/lib/constants';
import { fetchUserNotifications } from '@/services/notificationService';
import { cn } from '@/utils/cn';
import {
  getDismissedNotificationIds,
  persistDismissedNotificationIds,
} from '@/utils/notificationBuilder';

const TONE_ICON_STYLES = {
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  accent: 'bg-accent-soft text-accent',
};

function getCategoryIcon(category) {
  switch (category) {
    case 'exam':
    case 'task':
      return AlertTriangle;
    case 'revision':
      return RotateCcw;
    default:
      return CalendarClock;
  }
}

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [dismissedIds, setDismissedIds] = useState(new Set());
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);

  const refreshAlerts = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const list = await fetchUserNotifications(user.id);
      setAlerts(list);
      setDismissedIds(getDismissedNotificationIds(user.id));
    } catch {
      // Fail silently in header bell so navigation never breaks.
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    refreshAlerts();
    const handlePrefsUpdate = () => refreshAlerts();
    window.addEventListener('exam-tracker-notif-updated', handlePrefsUpdate);
    return () => {
      window.removeEventListener('exam-tracker-notif-updated', handlePrefsUpdate);
    };
  }, [refreshAlerts]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const visibleAlerts = useMemo(
    () => alerts.filter((a) => !dismissedIds.has(a.id)),
    [alerts, dismissedIds]
  );

  const handleDismissOne = (event, id) => {
    event.stopPropagation();
    const next = new Set(dismissedIds);
    next.add(id);
    setDismissedIds(next);
    persistDismissedNotificationIds(user?.id, next);
  };

  const handleDismissAll = () => {
    const next = new Set(dismissedIds);
    for (const a of visibleAlerts) next.add(a.id);
    setDismissedIds(next);
    persistDismissedNotificationIds(user?.id, next);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`Notifications (${visibleAlerts.length} unread)`}
        aria-expanded={open}
        onClick={() => {
          const nextOpen = !open;
          setOpen(nextOpen);
          if (nextOpen) refreshAlerts();
        }}
        className="relative inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-text-secondary transition-colors hover:bg-bg-subtle hover:text-primary"
      >
        <Bell className="h-4.5 w-4.5" />
        {visibleAlerts.length > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-text-inverse ring-2 ring-surface">
            {visibleAlerts.length > 9 ? '9+' : visibleAlerts.length}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-surface shadow-lg sm:w-96"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <p className="font-display text-sm font-semibold text-primary">
                  Notifications
                </p>
                <p className="text-[11px] text-text-muted">
                  {visibleAlerts.length > 0
                    ? `${visibleAlerts.length} active reminder${
                        visibleAlerts.length > 1 ? 's' : ''
                      }`
                    : 'All caught up'}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {visibleAlerts.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDismissAll}
                    title="Mark all read"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-accent hover:bg-accent-soft"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(ROUTES.SETTINGS);
                  }}
                  aria-label="Notification preferences"
                  className="cursor-pointer rounded-md p-1.5 text-text-muted hover:bg-bg-subtle hover:text-primary"
                >
                  <Settings className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex gap-1 border-b border-border px-3 py-2">
              {[
                { id: 'all', label: 'All' },
                { id: 'exam', label: 'Exams' },
                { id: 'task', label: 'Tasks' },
                { id: 'revision', label: 'Revisions' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={cn(
                    'cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
                    categoryFilter === cat.id
                      ? 'bg-accent-soft text-accent'
                      : 'text-text-secondary hover:text-primary'
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {loading && visibleAlerts.length === 0 ? (
                <p className="py-6 text-center text-xs text-text-muted">
                  Checking reminders...
                </p>
              ) : visibleAlerts.length === 0 ? (
                <div className="flex flex-col items-center gap-1.5 py-7 text-center">
                  <CheckCircle2 className="h-6 w-6 text-success" />
                  <p className="text-xs font-semibold text-primary">
                    You&apos;re all caught up
                  </p>
                  <p className="max-w-52 text-[11px] text-text-muted">
                    No urgent exams, overdue tasks, or missed sessions right now.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {visibleAlerts
                    .filter((a) => categoryFilter === 'all' || a.category === categoryFilter)
                    .map((alert) => {
                    const Icon = getCategoryIcon(alert.category);
                    return (
                      <div
                        key={alert.id}
                        className="group flex items-start gap-1.5 rounded-lg border border-transparent p-1.5 transition-colors hover:border-border hover:bg-bg/70"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            navigate(alert.to);
                          }}
                          className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 rounded-md p-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-accent"
                        >
                          <div
                            className={cn(
                              'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                              TONE_ICON_STYLES[alert.tone] ||
                                TONE_ICON_STYLES.accent
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-primary">
                              {alert.title}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-text-secondary">
                              {alert.description}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDismissOne(e, alert.id)}
                          aria-label={`Dismiss ${alert.title}`}
                          className="mt-1 rounded p-1 text-text-muted opacity-70 transition-opacity hover:bg-bg-subtle hover:text-primary group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
