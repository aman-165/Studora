import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  History,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Select,
  SkeletonCard,
  Textarea,
} from '@/components/common';
import { PomodoroRing } from '@/components/focus/PomodoroRing';
import { useAuth } from '@/hooks/useAuth';
import { useFocusTimer } from '@/hooks/useFocusTimer';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ROUTES } from '@/lib/constants';
import { fetchFocusWorkspace } from '@/services/focusService';
import { cn } from '@/utils/cn';
import { clampFocusMinutes } from '@/utils/focusTimerUtils';

export default function FocusTimerPage() {
  const { user, profile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const {
    hydrated,
    mode,
    customFocusMinutes,
    secondsLeft,
    totalSeconds,
    isRunning,
    soundEnabled,
    setSoundEnabled,
    plannedSessionId,
    setPlannedSessionId,
    subjectId,
    setSubjectId,
    topicId,
    setTopicId,
    notes,
    setNotes,
    markTopicDone,
    setMarkTopicDone,
    pendingCompletion,
    saving,
    lastSavedEvent,
    hasBusySession,
    toggleTimer,
    resetTimer,
    changeMode,
    updateCustomFocusDuration,
    applyLaunchTarget,
    finishSessionNow,
    retryPendingCompletion,
    dismissPendingCompletion,
  } = useFocusTimer();

  const focusMins = Number(profile?.pomodoro_focus_minutes || 25);
  const shortBreakMins = Number(profile?.pomodoro_short_break_minutes || 5);
  const longBreakMins = Number(profile?.pomodoro_long_break_minutes || 15);

  const MODES = useMemo(
    () => ({
      focus: {
        id: 'focus',
        label: 'Focus',
        minutes: customFocusMinutes,
        color: '#4F46E5',
      },
      short_break: {
        id: 'short_break',
        label: 'Quick break',
        minutes: shortBreakMins,
        color: '#16A34A',
      },
      long_break: {
        id: 'long_break',
        label: 'Long break',
        minutes: longBreakMins,
        color: '#7C3AED',
      },
    }),
    [customFocusMinutes, shortBreakMins, longBreakMins]
  );

  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [celebration, setCelebration] = useState(null);
  const [launchConflict, setLaunchConflict] = useState(null);
  const [durationDraft, setDurationDraft] = useState(String(customFocusMinutes));
  const handledSavedEventIdRef = useRef(null);
  const processedLocationKeyRef = useRef(null);

  useEffect(() => {
    setDurationDraft(String(customFocusMinutes));
  }, [customFocusMinutes]);

  const loadWorkspace = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchFocusWorkspace(user.id);
      setWorkspace(data);
      setSubjectId((prev) => prev || data.subjects[0]?.id || '');
    } catch (err) {
      setError(err?.message || 'Unable to load focus workspace.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, setSubjectId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  // Refresh workspace and show celebration whenever global timer persists a session.
  useEffect(() => {
    if (!lastSavedEvent || lastSavedEvent.id === handledSavedEventIdRef.current) {
      return;
    }
    handledSavedEventIdRef.current = lastSavedEvent.id;
    const savedSubjectName =
      workspace?.subjects?.find((s) => s.id === lastSavedEvent.subjectId)?.name ||
      'General Study';
    setCelebration({
      minutes: lastSavedEvent.minutes,
      subjectName: savedSubjectName,
    });
    loadWorkspace();
  }, [lastSavedEvent, workspace?.subjects, loadWorkspace]);

  // Handle incoming deep-link session launches without silently clobbering active/paused work.
  useEffect(() => {
    if (!hydrated || !location.state) return;
    const hasIncomingLaunch = Boolean(
      location.state.plannedSessionId ||
        location.state.subjectId ||
        location.state.topicTitle ||
        location.state.topicId ||
        location.state.durationMinutes
    );
    if (!hasIncomingLaunch) return;

    const launchKey = `${location.key}:${JSON.stringify(location.state)}`;
    if (processedLocationKeyRef.current === launchKey) return;
    processedLocationKeyRef.current = launchKey;

    const sameTarget =
      location.state.plannedSessionId &&
      location.state.plannedSessionId === plannedSessionId;
    if (sameTarget) return;

    if (hasBusySession) {
      setLaunchConflict(location.state);
    } else {
      applyLaunchTarget(location.state);
      navigate(ROUTES.FOCUS, { replace: true, state: null });
    }
  }, [
    hydrated,
    location.key,
    location.state,
    plannedSessionId,
    hasBusySession,
    applyLaunchTarget,
    navigate,
  ]);

  const activeMode = MODES[mode];
  const elapsedSeconds = Math.max(0, totalSeconds - secondsLeft);

  const handleModeChange = (nextMode) => {
    setCelebration(null);
    changeMode(nextMode);
  };

  const handleToggleTimer = () => {
    setCelebration(null);
    toggleTimer();
  };

  const handleDurationBlur = () => {
    const clamped = clampFocusMinutes(durationDraft, focusMins);
    setDurationDraft(String(clamped));
    updateCustomFocusDuration(clamped);
  };

  const availableTopics = useMemo(() => {
    const subj = (workspace?.subjects || []).find((s) => s.id === subjectId);
    if (!subj) return [];
    return (subj.units || []).flatMap((u) =>
      (u.topics || []).map((t) => ({
        value: t.id,
        label: `Unit ${u.unit_number}: ${t.title}`,
      }))
    );
  }, [workspace?.subjects, subjectId]);

  const subjectById = useMemo(() => {
    const map = {};
    for (const s of workspace?.subjects || []) map[s.id] = s;
    return map;
  }, [workspace?.subjects]);

  const rightAside = workspace ? (
    <div className="space-y-5 sm:space-y-6">
      <Card padding="compact">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-warning" />
            <CardTitle>Today&apos;s Focus</CardTitle>
          </div>
          <CardDescription>
            Every completed sprint updates your streak and analytics.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-3.5">
            <p className="text-[11px] text-text-muted">Focused today</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-primary">
              {workspace.todaysMinutes}m
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-3.5">
            <p className="text-[11px] text-text-muted">Study streak</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-accent">
              {workspace.streaks.currentStreak}d
            </p>
          </div>
        </CardContent>
      </Card>

      <Card padding="compact">
        <CardHeader
          className="pb-3"
          action={
            <Link
              to={ROUTES.HISTORY}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <History className="h-3.5 w-3.5" />
              View history
            </Link>
          }
        >
          <CardTitle>Your sessions today</CardTitle>
        </CardHeader>
        <CardContent>
          {workspace.todaysSessions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border py-5 text-center text-xs text-text-muted">
              Your completed sessions will appear here.
            </p>
          ) : (
            <div className="space-y-2">
              {workspace.todaysSessions.slice(0, 5).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-bg/60 px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      style={{
                        backgroundColor:
                          subjectById[s.subject_id]?.color || '#2563EB',
                      }}
                      className="h-2 w-2 shrink-0 rounded-full"
                    />
                    <span className="truncate font-medium text-primary">
                      {subjectById[s.subject_id]?.name || 'General Study'}
                    </span>
                  </div>
                  <Badge variant="success" size="sm">
                    {s.duration}m
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  ) : null;

  return (
    <DashboardLayout
      title="Focus Timer"
      subtitle="One task at a time. Start a focused sprint, take a break, and build your study streak."
      rightAside={rightAside}
      rightActions={
        <button
          type="button"
          onClick={() => setSoundEnabled((prev) => !prev)}
          aria-label={soundEnabled ? 'Mute timer chime' : 'Enable timer chime'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-text-secondary transition-colors hover:bg-bg-subtle hover:text-primary"
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4" />
          ) : (
            <VolumeX className="h-4 w-4" />
          )}
        </button>
      }
    >
      {loading ? (
        <SkeletonCard lines={6} />
      ) : error ? (
        <ErrorState
          title="Could not load Focus Timer"
          description={error}
          onRetry={loadWorkspace}
        />
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {/* Unsaved Offline Session Recovery Banner */}
          {pendingCompletion && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-warning-border bg-warning-soft/80 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                <div>
                  <p className="text-sm font-semibold text-primary">
                    Completed session waiting to sync (
                    {Math.max(1, Math.round(pendingCompletion.elapsedSeconds / 60))}m)
                  </p>
                  <p className="text-xs text-text-secondary">
                    Your finished focus sprint is stored safely in this browser and will sync automatically when connected.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={dismissPendingCompletion}
                >
                  Discard
                </Button>
                <Button
                  variant="accent"
                  size="sm"
                  leftIcon={RefreshCw}
                  isLoading={saving}
                  onClick={retryPendingCompletion}
                >
                  Retry Save
                </Button>
              </div>
            </div>
          )}

          {/* Paused/Active Session Switch Confirmation Banner */}
          {launchConflict && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-accent-border bg-accent-soft/70 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-sm font-semibold text-primary">
                  A focus sprint is currently in progress
                </p>
                <p className="text-xs text-text-secondary">
                  Switch to{' '}
                  <strong>
                    {launchConflict.topicTitle || 'the selected study session'}
                  </strong>{' '}
                  or keep your active timer running?
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setLaunchConflict(null);
                    navigate(ROUTES.FOCUS, { replace: true, state: null });
                  }}
                >
                  Keep Current
                </Button>
                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => {
                    applyLaunchTarget(launchConflict);
                    setLaunchConflict(null);
                    navigate(ROUTES.FOCUS, { replace: true, state: null });
                  }}
                >
                  Switch Session
                </Button>
              </div>
            </div>
          )}

          {/* Celebration Banner */}
          <AnimatePresence>
            {celebration && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="flex flex-col gap-3 rounded-xl border border-success-border bg-success-soft/70 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success text-text-inverse">
                    <Sparkles className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-primary">
                      Session Complete! +{celebration.minutes} minutes logged
                    </p>
                    <p className="text-xs text-text-secondary">
                      Great work on {celebration.subjectName}. Take a{' '}
                      {shortBreakMins}-minute short break before your next sprint.
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={Coffee}
                  onClick={() => handleModeChange('short_break')}
                >
                  Start Break
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Timer Card */}
          <Card className="overflow-hidden p-4 sm:p-6 lg:p-8">
            <div className="flex flex-col items-center space-y-5 sm:space-y-6">
              <div className="w-full max-w-xl text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Your next focus</p>
                <h2 className="mt-1 text-lg font-semibold text-primary sm:text-xl">
                  {mode === 'focus' ? 'Make progress on one thing' : 'Recharge before the next sprint'}
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  {mode === 'focus' ? 'Put distractions aside and work at your own pace.' : 'A short break helps you return with fresh energy.'}
                </p>
              </div>
              {plannedSessionId && (
                <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-accent-border bg-accent-soft px-3 py-1.5 text-xs">
                  <span className="font-semibold text-accent">
                    Linked to Planned Study Session
                  </span>
                  <button
                    type="button"
                    onClick={() => setPlannedSessionId(null)}
                    className="cursor-pointer font-medium text-text-secondary underline hover:text-primary"
                  >
                    Unlink
                  </button>
                </div>
              )}

              {/* Mode Tabs */}
              <div className="inline-flex flex-wrap justify-center gap-1 rounded-xl border border-border bg-bg p-1">
                {Object.values(MODES).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleModeChange(item.id)}
                    className={cn(
                      'cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm',
                      mode === item.id
                        ? 'bg-surface text-primary shadow-xs'
                        : 'text-text-secondary hover:text-primary'
                    )}
                  >
                    {item.label} · {item.minutes} min
                  </button>
                ))}
              </div>

              {mode === 'focus' && (
                <div className="flex items-center gap-2 rounded-lg border border-border bg-bg px-3 py-2 text-sm">
                  <label htmlFor="focus-duration" className="text-text-secondary">
                    Session length:
                  </label>
                  <input
                    id="focus-duration"
                    type="number"
                    min="1"
                    max="180"
                    value={durationDraft}
                    disabled={isRunning || secondsLeft !== totalSeconds}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDurationDraft(raw);
                      const parsed = Number(raw);
                      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 180) {
                        updateCustomFocusDuration(parsed);
                      }
                    }}
                    onBlur={handleDurationBlur}
                    className="w-20 rounded-md border border-border bg-surface px-2 py-1 text-center font-semibold text-primary disabled:opacity-50"
                  />
                  <span className="text-text-muted">minutes</span>
                </div>
              )}

              {/* Ring Display */}
              <PomodoroRing
                secondsRemaining={secondsLeft}
                totalSeconds={totalSeconds}
                modeLabel={activeMode.label}
                accentColor={activeMode.color}
                isRunning={isRunning}
              />

              {/* Controls */}
              <div className="grid w-full max-w-md grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:justify-center sm:gap-3">
                <Button
                  variant={isRunning ? 'secondary' : 'accent'}
                  size="lg"
                  block
                  leftIcon={isRunning ? Pause : Play}
                  onClick={handleToggleTimer}
                >
                  {isRunning
                    ? 'Pause'
                    : secondsLeft < totalSeconds && secondsLeft > 0
                      ? 'Resume'
                      : 'Start focusing'}
                </Button>

                <Button
                  variant="outline"
                  size="lg"
                  block
                  leftIcon={RotateCcw}
                  onClick={resetTimer}
                  disabled={secondsLeft === totalSeconds && !isRunning}
                >
                  Restart
                </Button>

                {mode === 'focus' && elapsedSeconds >= 60 && (
                  <Button
                    variant="outline"
                    size="lg"
                    block
                    leftIcon={CheckCircle2}
                    isLoading={saving}
                    onClick={() => finishSessionNow(elapsedSeconds)}
                  >
                    Finish &amp; save
                  </Button>
                )}
              </div>
            </div>
          </Card>

          {/* Session Context Form */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-accent" />
                <CardTitle>What are you working on?</CardTitle>
              </div>
              <CardDescription>
                Set a subject or topic to keep your study history organized. You can also focus on general study.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Select
                  label="Subject"
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setTopicId('');
                  }}
                  options={[
                    { value: '', label: 'General Study' },
                    ...(workspace?.subjects || []).map((s) => ({
                      value: s.id,
                      label: s.name,
                    })),
                  ]}
                />

                <Select
                  label="Topic (Optional)"
                  value={topicId}
                  onChange={(e) => setTopicId(e.target.value)}
                  disabled={availableTopics.length === 0}
                  options={[
                    {
                      value: '',
                      label:
                        availableTopics.length > 0
                          ? 'Select a topic (optional)'
                          : 'No topics in selected subject',
                    },
                    ...availableTopics,
                  ]}
                />
              </div>

              {topicId && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-text-secondary select-none sm:text-sm">
                  <input
                    type="checkbox"
                    checked={markTopicDone}
                    onChange={(e) => setMarkTopicDone(e.target.checked)}
                    className="h-4 w-4 rounded border-border-strong text-accent focus:ring-2 focus:ring-accent"
                  />
                  Automatically mark this topic complete when the session ends
                </label>
              )}

              <Textarea
                label="Your goal for this session"
                rows={2}
                placeholder="What would you like to complete?"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
