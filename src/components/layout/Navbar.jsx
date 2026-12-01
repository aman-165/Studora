import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Clock,
  FolderOpen,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  User,
} from 'lucide-react';

import { Button, Dropdown } from '@/components/common';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { useAuth } from '@/hooks/useAuth';
import { useFocusTimer } from '@/hooks/useFocusTimer';
import { useToast } from '@/hooks/useToast';
import { ROUTES } from '@/lib/constants';
import {
  getThemePreference,
  resolveEffectiveTheme,
  saveThemePreference,
} from '@/utils/theme';

function formatClock(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function Navbar({ title, subtitle, onOpenMobileMenu, rightActions }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, profile, signOut } = useAuth();
  const { isRunning, secondsLeft, mode, pendingCompletion } = useFocusTimer();

  const [effectiveTheme, setEffectiveTheme] = useState(() =>
    resolveEffectiveTheme(getThemePreference())
  );

  const handleToggleTheme = () => {
    const next = effectiveTheme === 'dark' ? 'light' : 'dark';
    setEffectiveTheme(saveThemePreference(next));
  };

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Student';
  const displayEmail = user?.email || '';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success('Signed out', 'See you in your next study session.');
      navigate(ROUTES.LOGIN, { replace: true });
    } catch (error) {
      toast.error('Sign out failed', error?.message || 'Please try again.');
    }
  };

  const profileMenuItems = [
    { label: 'Profile', icon: User, onClick: () => navigate(ROUTES.PROFILE) },
    { label: 'Settings', icon: Settings, onClick: () => navigate(ROUTES.SETTINGS) },
    {
      label: effectiveTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      icon: effectiveTheme === 'dark' ? Sun : Moon,
      onClick: handleToggleTheme,
    },
    { divider: true },
    { label: 'Sign out', icon: LogOut, danger: true, onClick: handleSignOut },
  ];

  const iconButtonClass =
    'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-bg-subtle hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-surface/95 backdrop-blur-xl">
      <div className="mx-auto flex min-h-14 w-full min-w-0 items-center gap-2 px-3 sm:min-h-16 sm:gap-3 sm:px-5 lg:px-6">
        {/* Navigation and page identity */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className={`${iconButtonClass} border border-border/70 lg:hidden`}
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[15px] font-semibold tracking-tight text-primary sm:text-xl">
            {title}
          </h1>
          {subtitle && (
            <p className="hidden max-w-[42rem] truncate text-xs text-text-muted sm:block">
              {subtitle}
            </p>
          )}
        </div>

        {/* One compact, consistent toolbar on all mobile pages */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <CommandPalette />

          {/* Running timer is shown only when it needs the user's attention */}
          {(isRunning || pendingCompletion) && (
            <Link
              to={ROUTES.FOCUS}
              title={pendingCompletion ? 'Focus session needs saving' : 'Focus timer running'}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 text-xs font-semibold text-accent"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span className="tabular-nums">
                {pendingCompletion
                  ? 'Save pending'
                  : `${mode === 'focus' ? '' : 'Break '}${formatClock(secondsLeft)}`}
              </span>
            </Link>
          )}

          {/* Page-specific action: desktop only. Mobile actions live in page content. */}
          {rightActions ? (
            <div className="hidden sm:flex shrink-0 items-center">{rightActions}</div>
          ) : (
            <div className="hidden sm:block">
              <Dropdown
                align="right"
                items={[
                  { label: 'Schedule study session', icon: CalendarDays, onClick: () => navigate(ROUTES.PLANNER) },
                  { label: 'Add task', icon: CheckSquare, onClick: () => navigate(ROUTES.TASKS) },
                  { label: 'Add subject', icon: BookOpen, onClick: () => navigate(ROUTES.SUBJECTS) },
                  { label: 'Upload document', icon: FolderOpen, onClick: () => navigate(ROUTES.DOCUMENTS) },
                ]}
                trigger={
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={Plus}
                    className="h-9 rounded-xl border-border bg-surface px-3 text-xs"
                  >
                    Add
                  </Button>
                }
              />
            </div>
          )}

          <div className="hidden sm:flex items-center">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={effectiveTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={effectiveTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className={`${iconButtonClass} border border-border/70`}
            >
              {effectiveTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <NotificationBell />

          <Dropdown
            align="right"
            header={
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-primary">{displayName}</p>
                {displayEmail && <p className="truncate text-[11px] text-text-muted">{displayEmail}</p>}
              </div>
            }
            items={profileMenuItems}
            trigger={
              <button
                type="button"
                aria-label={`Account menu for ${displayName}`}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-text-inverse shadow-sm transition-transform active:scale-95 sm:h-9 sm:w-auto sm:gap-2 sm:rounded-xl sm:bg-transparent sm:px-1.5 sm:text-primary sm:shadow-none"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-semibold text-text-inverse">
                  {initials || 'ST'}
                </span>
                <span className="hidden max-w-24 truncate text-xs font-medium lg:block">
                  {displayName}
                </span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-text-muted sm:block" />
              </button>
            }
          />
        </div>
      </div>
    </header>
  );
}
