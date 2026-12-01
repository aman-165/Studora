import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  X,
} from 'lucide-react';
import { APP_CONFIG, ROUTES } from '@/lib/constants';
import { NAV_GROUPS } from '@/lib/navigation';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/utils/cn';

function SidebarContent({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  isMobile = false,
  onCloseMobile,
}) {
  const { profile } = useAuth();
  const focusMinutes = Number(profile?.pomodoro_focus_minutes || 25);
  return (
    <div className="flex h-full flex-col bg-surface">


      {/* Brand Header */}
<div
  className={cn(
    'flex h-16 shrink-0 items-center border-b border-border/70 px-3.5',
    collapsed ? 'justify-center' : 'justify-between'
  )}
>
  <NavLink
    to={ROUTES.DASHBOARD}
    onClick={onNavigate}
    className={cn(
      'group flex min-w-0 items-center',
      collapsed ? 'justify-center' : 'gap-3'
    )}
  >
    {/* Logo Container */}
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent-soft">
      <img
        src="/branding/studora-symbol.svg"
        alt=""
        className="h-9 w-9 max-w-none object-contain transition-transform duration-200 group-hover:scale-110"
      />
    </div>

    {/* Brand Identity */}
    {!collapsed && (
      <div className="flex min-w-0 flex-col justify-center gap-1">
        <p className="truncate font-display text-[17px] font-bold leading-none tracking-[-0.045em] text-primary">
          {APP_CONFIG.name}
        </p>

        <p className="truncate text-[11px] font-medium leading-none tracking-[0.01em] text-text-muted">
          {APP_CONFIG.tagline}
        </p>
      </div>
    )}
  </NavLink>

  {/* Sidebar Controls */}
  {isMobile ? (
    <button
      type="button"
      onClick={onCloseMobile}
      aria-label="Close navigation menu"
      className="ml-2 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-bg-subtle hover:text-primary"
    >
      <X className="h-4 w-4" />
    </button>
  ) : (
    onToggleCollapse &&
    !collapsed && (
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label="Collapse sidebar"
        className="ml-2 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-bg-subtle hover:text-primary lg:inline-flex"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
    )
  )}
</div>

      {/* Navigation Groups */}
      <nav
        aria-label="Primary navigation"
        className="scrollbar-subtle flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1.5">
            {!collapsed && (
              <p className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-[0.13em] text-text-muted">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex min-h-11 items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-[background-color,color,transform] duration-150 hover:translate-x-0.5',
                      collapsed && 'justify-center px-2',
                      isActive
                        ? 'bg-accent-soft text-brand font-semibold before:absolute before:inset-y-2 before:left-0 "before:w-[3px]" before:rounded-full before:bg-accent'
                        : 'text-text-secondary hover:bg-bg-subtle hover:text-primary'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={cn(
                          '"h-[18px]" "w-[18px]" shrink-0 transition-colors duration-150',
                          isActive
                            ? 'text-accent'
                            : 'text-text-muted group-hover:text-primary'
                        )}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer Focus Callout / Expand Button */}
      <div className="shrink-0 border-t border-border/80 p-3">
        {collapsed && !isMobile ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="flex w-full items-center justify-center rounded-lg p-2 text-text-muted transition-colors hover:bg-bg-subtle hover:text-primary"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <NavLink
            to={ROUTES.FOCUS}
            onClick={onNavigate}
            className="group flex items-center gap-3 rounded-xl border border-border/80 bg-bg-subtle/60 px-3 py-3 transition-all hover:border-accent-border hover:bg-accent-soft/60 hover:shadow-sm"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
              <Flame className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-primary">
                Start Focus Session
              </p>
              <p className="truncate text-[11px] text-text-muted">
                {focusMinutes} min Pomodoro timer
              </p>
            </div>
          </NavLink>
        )}
      </div>
    </div>
  );
}

export function Sidebar({
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}) {
  useEffect(() => {
    if (!mobileOpen) return undefined;

    const handleEscape = (e) => {
      if (e.key === 'Escape') onCloseMobile?.();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border bg-surface transition-[width] duration-200 lg:block',
          collapsed ? '"w-[4.5rem]"' : 'w-64'
        )}
      >
        <div className="h-full">
          <SidebarContent
            collapsed={collapsed}
            onToggleCollapse={onToggleCollapse}
          />
        </div>
      </aside>

      {/* Mobile & Tablet Slide-over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-primary/45 backdrop-blur-[1px]"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="relative z-10 h-full 'w-[19rem]' max-w-[88vw] border-r border-border bg-surface shadow-xl"
            >
              <SidebarContent
                isMobile
                onCloseMobile={onCloseMobile}
                onNavigate={onCloseMobile}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
