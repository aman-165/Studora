import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonList,
} from '@/components/common';
import {
  AutoRebalanceModal,
  PlanAdaptationModal,
  RescheduleModal,
  SessionCard,
  SessionFormModal,
  SmartPlanModal,
} from '@/components/planner';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ROUTES } from '@/lib/constants';
import {
  completeStudySession,
  deleteStudySession,
  fetchPlannerWorkspace,
  markSessionMissed,
} from '@/services/plannerService';
import { cn } from '@/utils/cn';
import { parseLocalDate, toLocalDateString } from '@/utils/dateUtils';
import { analyzePlanAdaptation } from '@/utils/academic/planAdaptationEngine';
import { getDateBudgetInfo, getStudyBudgetPrefs } from '@/utils/studyBudget';

const VIEWS = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'calendar', label: 'Calendar' },
];

function getWeekDates(anchorDateStr) {
  const anchor = parseLocalDate(anchorDateStr) || new Date();
  const day = anchor.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMonday);

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {
      dateStr: toLocalDateString(d),
      weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: d.getDate(),
      monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
    };
  });
}

function getMonthCalendarCells(anchorDateStr) {
  const anchor = parseLocalDate(anchorDateStr) || new Date();
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
  const cells = [];

  for (let i = 0; i < startOffset; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= lastDay.getDate(); day += 1) {
    const d = new Date(year, month, day);
    cells.push({
      dateStr: toLocalDateString(d),
      dayNum: day,
    });
  }
  return {
    monthLabel: firstDay.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    }),
    cells,
  };
}

export default function StudyPlannerPage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const toast = useToast();

  const [sessions, setSessions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [exams, setExams] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [view, setView] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(
    toLocalDateString(new Date())
  );

  const [sessionModal, setSessionModal] = useState({
    open: false,
    session: null,
  });
  const [smartPlanOpen, setSmartPlanOpen] = useState(false);
  const [rebalanceOpen, setRebalanceOpen] = useState(false);
  const [adaptationOpen, setAdaptationOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadPlanner = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchPlannerWorkspace(user.id);
      setSessions(data.sessions);
      setSubjects(data.subjects);
      setExams(data.exams || []);
      setTasks(data.tasks || []);
    } catch (err) {
      setError(err?.message || 'Unable to load study planner.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadPlanner();
  }, [loadPlanner]);

  const { subjectById, topicTitleById } = useMemo(() => {
    const sMap = {};
    const tMap = {};
    for (const s of subjects) {
      sMap[s.id] = s;
      for (const u of s.units || []) {
        for (const t of u.topics || []) {
          tMap[t.id] = t.title;
        }
      }
    }
    return { subjectById: sMap, topicTitleById: tMap };
  }, [subjects]);

  const todayStr = toLocalDateString(new Date());

  const adaptationProposal = useMemo(
    () =>
      analyzePlanAdaptation({
        subjects,
        exams,
        tasks,
        sessions,
        todayStr,
      }),
    [subjects, exams, tasks, sessions, todayStr]
  );

  // Missed sessions or past-due uncompleted planned sessions
  const missedOrOverdueSessions = useMemo(
    () =>
      sessions.filter(
        (s) =>
          !s.completed &&
          s.status !== 'Completed' &&
          (s.status === 'Missed' || s.session_date < todayStr)
      ),
    [sessions, todayStr]
  );

  const sessionsByDate = useMemo(() => {
    const map = {};
    for (const s of sessions) {
      if (!map[s.session_date]) map[s.session_date] = [];
      map[s.session_date].push(s);
    }
    return map;
  }, [sessions]);

  const dailySessions = sessionsByDate[selectedDate] || [];
  const studyBudget = useMemo(
    () => getStudyBudgetPrefs(user?.id, profile?.weekly_study_goal_hours || 18),
    [user?.id, profile?.weekly_study_goal_hours]
  );
  const selectedBudgetInfo = useMemo(
    () => getDateBudgetInfo(selectedDate, studyBudget),
    [selectedDate, studyBudget]
  );
  const scheduledDailyMinutes = useMemo(
    () =>
      dailySessions
        .filter((s) => s.status !== 'Missed')
        .reduce((sum, s) => sum + Number(s.duration || 0), 0),
    [dailySessions]
  );
  const isOverDailyCap = scheduledDailyMinutes > selectedBudgetInfo.maxMinutes;
  const weekDays = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const monthCalendar = useMemo(
    () => getMonthCalendarCells(selectedDate),
    [selectedDate]
  );

  const shiftDate = (direction) => {
    const current = parseLocalDate(selectedDate) || new Date();
    if (view === 'daily') {
      current.setDate(current.getDate() + direction);
    } else if (view === 'weekly') {
      current.setDate(current.getDate() + direction * 7);
    } else {
      current.setMonth(current.getMonth() + direction);
    }
    setSelectedDate(toLocalDateString(current));
  };

  const handleStartFocus = (session) => {
    navigate(ROUTES.FOCUS, {
      state: {
        plannedSessionId: session.id,
        subjectId: session.subject_id || '',
        topicId: session.topic_id || '',
        topicTitle: session.notes || topicTitleById[session.topic_id] || '',
        durationMinutes: session.duration || undefined,
      },
    });
  };

  const handleCompleteSession = async (session, markTopicCompleted) => {
    setBusyId(session.id);
    try {
      await completeStudySession(session, markTopicCompleted, user?.id);
      toast.success(
        'Study session completed!',
        markTopicCompleted
          ? `${session.duration} min added to history & linked topic marked Complete.`
          : `${session.duration} min added to your study history and streak.`
      );
      await loadPlanner();
    } catch (err) {
      toast.error('Update failed', err?.message || 'Could not complete session.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkMissed = async (session) => {
    setBusyId(session.id);
    try {
      await markSessionMissed(session.id, user?.id);
      toast.warning(
        'Session marked missed',
        'You can reschedule it anytime from the banner or card.'
      );
      await loadPlanner();
    } catch (err) {
      toast.error('Update failed', err?.message || 'Could not update session.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteStudySession(deleteTarget.id, user?.id);
      toast.success('Session removed', 'Study planner updated.');
      setDeleteTarget(null);
      await loadPlanner();
    } catch (err) {
      toast.error('Delete failed', err?.message || 'Could not delete session.');
    } finally {
      setDeleting(false);
    }
  };

  const selectedDateFormatted = (
    parseLocalDate(selectedDate) || new Date()
  ).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <DashboardLayout
      title="Study Planner"
      subtitle="Plan daily and weekly study blocks, track completion, and reschedule missed sessions."
    >
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          title="Your Study Schedule"
          description="Balance daily focus blocks across exams without overloading your budget."
          actions={
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
              {adaptationProposal.needsAdaptation && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={AlertTriangle}
                  onClick={() => setAdaptationOpen(true)}
                  className="col-span-2 min-w-0 w-full sm:col-span-1 sm:w-auto"
                >
                  Adapt Plan ({adaptationProposal.proposedChanges.length})
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                leftIcon={Sparkles}
                onClick={() => setSmartPlanOpen(true)}
                className="min-w-0 w-full sm:w-auto"
              >
                Create smart plan
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={Plus}
                onClick={() => setSessionModal({ open: true, session: null })}
                className="min-w-0 w-full sm:w-auto"
              >
                Schedule Session
              </Button>
            </div>
          }
        />
        {/* Planner overview */}
        {!loading && !error && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Sessions planned', value: sessions.filter((s) => s.session_date === todayStr && s.status !== 'Missed').length, detail: 'for today', tone: 'bg-accent-soft text-accent', icon: CalendarDays },
              { label: 'Study time', value: `${Math.round(sessions.filter((s) => s.session_date === todayStr && s.status !== 'Missed').reduce((n, s) => n + Number(s.duration || 0), 0) / 60 * 10) / 10}h`, detail: 'planned today', tone: 'bg-info-soft text-info', icon: CalendarClock },
              { label: 'Completed', value: sessions.filter((s) => s.session_date === todayStr && (s.completed || s.status === 'Completed')).length, detail: 'sessions today', tone: 'bg-success-soft text-success', icon: Sparkles },
              { label: 'Needs attention', value: missedOrOverdueSessions.length, detail: 'missed / overdue', tone: 'bg-warning-soft text-warning', icon: AlertTriangle },
            ].map((metric) => (
              <Card key={metric.label} padding="compact" className="border-border/70">
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${metric.tone} sm:h-10 sm:w-10`}>
                    <metric.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-semibold uppercase tracking-wide leading-tight text-text-muted sm:text-[11px]">{metric.label}</p>
                    <p className="font-display text-xl font-bold leading-tight text-primary sm:text-xl">{metric.value}</p>
                    <p className="text-[11px] leading-tight text-text-muted sm:text-xs">{metric.detail}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Missed / Reschedule Alert Banner */}
        {!loading && missedOrOverdueSessions.length > 0 && (
          <Card padding="compact" className="border-warning-border/70 bg-warning-soft/30">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-warning" />
                <div>
                  <p className="text-sm font-semibold text-primary">
                    {missedOrOverdueSessions.length} missed or past-due study
                    session{missedOrOverdueSessions.length > 1 ? 's' : ''}
                  </p>
                  <p className="text-xs text-text-secondary">
                    Stay on track by rescheduling unfinished blocks to an open
                    slot this week.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {missedOrOverdueSessions.length > 1 && (
                  <Button
                    variant="accent"
                    size="sm"
                    leftIcon={Sparkles}
                    onClick={() => setRebalanceOpen(true)}
                  >
                    Auto-Rebalance All
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={CalendarClock}
                  onClick={() => setRescheduleTarget(missedOrOverdueSessions[0])}
                >
                  Reschedule Next
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Controls Bar: View Switcher + Date Navigator */}
        <Card padding="compact" className="border-border/80 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid w-full grid-cols-3 rounded-xl border border-border/80 bg-bg-subtle/60 p-1 sm:inline-flex sm:w-auto">
              {VIEWS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={cn(
                    'cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm',
                    view === tab.id
                      ? 'bg-surface text-primary shadow-xs'
                      : 'text-text-secondary hover:text-primary'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                aria-label="Previous period"
                className="rounded-xl border border-border/80 bg-surface p-2.5 text-text-secondary transition-colors hover:bg-bg-subtle hover:text-primary"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span className="min-w-0 flex-1 text-center text-xs font-semibold text-primary sm:min-w-40 sm:flex-none sm:text-sm">
                {view === 'calendar'
                  ? monthCalendar.monthLabel
                  : view === 'weekly'
                    ? `${weekDays[0].monthShort} ${weekDays[0].dayNum} – ${weekDays[6].monthShort} ${weekDays[6].dayNum}`
                    : selectedDateFormatted}
              </span>

              <button
                type="button"
                onClick={() => shiftDate(1)}
                aria-label="Next period"
                className="rounded-xl border border-border/80 bg-surface p-2.5 text-text-secondary transition-colors hover:bg-bg-subtle hover:text-primary"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedDate(todayStr)}
              >
                Today
              </Button>
            </div>
          </div>

          {view === 'daily' && (
            <div className="mt-3 flex flex-col gap-2 border-t border-border/70 pt-3 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <span className="text-text-secondary">
                {selectedBudgetInfo.isWeekend ? 'Weekend' : 'Weekday'} daily budget:{' '}
                <strong className="text-primary">
                  {selectedBudgetInfo.targetMinutes} min
                </strong>{' '}
                (cap {selectedBudgetInfo.maxMinutes} min · starts {selectedBudgetInfo.preferredStartTime})
              </span>
              <Badge
                variant={
                  isOverDailyCap
                    ? 'danger'
                    : scheduledDailyMinutes > selectedBudgetInfo.targetMinutes
                      ? 'warning'
                      : 'accent'
                }
                size="sm"
              >
                Scheduled: {scheduledDailyMinutes} / {selectedBudgetInfo.targetMinutes} min
              </Badge>
            </div>
          )}
        </Card>

        {/* Schedule content */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div>
            <h2 className="font-display text-base font-semibold text-primary">Your schedule</h2>
            <p className="mt-0.5 text-xs text-text-muted">Choose a date to see, manage, or start your study sessions.</p>
          </div>
          {view === 'daily' && dailySessions.length > 0 && (
            <Badge variant="accent">{dailySessions.length} session{dailySessions.length === 1 ? '' : 's'}</Badge>
          )}
        </div>

        {/* Main Planner View */}
        {loading ? (
          <SkeletonList count={4} />
        ) : error ? (
          <ErrorState
            title="Could not load study planner"
            description={error}
            onRetry={loadPlanner}
          />
        ) : view === 'daily' ? (
          dailySessions.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={selectedDate === todayStr ? "Your day is still open" : `Nothing planned for this day`}
              description="Add a study block for a subject or topic, or let Smart Plan build a balanced schedule for you."
              actionLabel="Schedule Session"
              onAction={() => setSessionModal({ open: true, session: null })}
            />
          ) : (
            <div className="space-y-3">
              {dailySessions.map((session) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  subject={subjectById[session.subject_id]}
                  topicTitle={topicTitleById[session.topic_id]}
                  busy={busyId === session.id}
                  onStartFocus={handleStartFocus}
                  onComplete={handleCompleteSession}
                  onMarkMissed={handleMarkMissed}
                  onReschedule={(s) => setRescheduleTarget(s)}
                  onEdit={(s) => setSessionModal({ open: true, session: s })}
                  onDelete={(s) => setDeleteTarget(s)}
                />
              ))}
            </div>
          )
        ) : view === 'weekly' ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-7">
            {weekDays.map((day) => {
              const daySessions = sessionsByDate[day.dateStr] || [];
              const isToday = day.dateStr === todayStr;

              return (
                <Card
                  key={day.dateStr}
                  padding="compact"
                  className={cn(
                    'flex flex-col gap-2.5',
                    isToday && 'border-accent ring-1 ring-accent/20'
                  )}
                >
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <div>
                      <p className={cn("text-[11px] font-semibold uppercase tracking-wide", isToday ? "text-accent" : "text-text-muted")}>
                        {day.weekday}{isToday ? " · Today" : ""}
                      </p>
                      <p className="font-display text-sm font-bold text-primary">
                        {day.monthShort} {day.dayNum}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(day.dateStr);
                        setSessionModal({ open: true, session: null });
                      }}
                      aria-label={`Add session on ${day.dateStr}`}
                      className="rounded-md p-1 text-text-muted hover:bg-bg-subtle hover:text-primary"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  {daySessions.length === 0 ? (
                    <p className="py-4 text-center text-[11px] text-text-muted">
                      No sessions
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {daySessions.map((s) => {
                        const subj = subjectById[s.subject_id];
                        const done = s.completed || s.status === 'Completed';
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setSelectedDate(day.dateStr);
                              setView('daily');
                            }}
                            className={cn(
                              'w-full cursor-pointer rounded-lg border border-border p-2 text-left transition-colors hover:border-accent',
                              done ? 'bg-bg/70 opacity-75' : 'bg-surface'
                            )}
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                style={{
                                  backgroundColor: subj?.color || '#2563EB',
                                }}
                                className="h-2 w-2 shrink-0 rounded-full"
                              />
                              <p className="truncate text-xs font-semibold text-primary">
                                {subj?.name || 'General'}
                              </p>
                            </div>
                            <div className="mt-1 flex items-center justify-between text-[11px] text-text-muted">
                              <span>{s.start_time?.slice(0, 5) || 'Anytime'}</span>
                              <span>{s.duration}m</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        ) : (
          /* Calendar Month View */
          <Card padding="compact">
            <CardContent className="space-y-2">
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-text-muted">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d} className="py-1.5">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {monthCalendar.cells.map((cell, index) => {
                  if (!cell) {
                    return <div key={`empty-${index}`} className="h-16 sm:h-24" />;
                  }
                  const daySessions = sessionsByDate[cell.dateStr] || [];
                  const isToday = cell.dateStr === todayStr;
                  const isSelected = cell.dateStr === selectedDate;

                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => {
                        setSelectedDate(cell.dateStr);
                        setView('daily');
                      }}
                      className={cn(
                        'flex h-14 cursor-pointer flex-col justify-between rounded-xl border p-1.5 text-left transition-colors sm:h-24 sm:p-2',
                        isSelected
                          ? 'border-accent bg-accent-soft/40'
                          : isToday
                            ? 'border-primary bg-surface'
                            : 'border-border bg-surface hover:bg-bg-subtle/60'
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={cn(
                            'tabular-nums text-[11px] font-semibold sm:text-xs',
                            isToday ? 'text-accent' : 'text-primary'
                          )}
                        >
                          {cell.dayNum}
                        </span>
                        {daySessions.length > 0 && (
                          <>
                            <span className="tabular-nums text-[10px] font-bold text-accent sm:hidden">
                              {daySessions.length}
                            </span>
                            <span className="hidden sm:inline-flex">
                              <Badge variant="accent" size="sm">
                                {daySessions.length}
                              </Badge>
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-0.5 sm:gap-1">
                        {daySessions.slice(0, 4).map((s) => (
                          <span
                            key={s.id}
                            style={{
                              backgroundColor:
                                subjectById[s.subject_id]?.color || '#2563EB',
                            }}
                            className="h-1.5 w-1.5 rounded-full sm:w-3"
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <SessionFormModal
        isOpen={sessionModal.open}
        onClose={() => setSessionModal({ open: false, session: null })}
        userId={user?.id}
        subjects={subjects}
        existingSessions={sessions}
        session={sessionModal.session}
        defaultDate={selectedDate}
        onSaved={loadPlanner}
      />

      <RescheduleModal
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        session={rescheduleTarget}
        onRescheduled={loadPlanner}
      />

      <SmartPlanModal
        isOpen={smartPlanOpen}
        onClose={() => setSmartPlanOpen(false)}
        userId={user?.id}
        defaultDate={selectedDate}
        weeklyGoalHours={profile?.weekly_study_goal_hours || 18}
        studyBudget={studyBudget}
        subjects={subjects}
        exams={exams}
        tasks={tasks}
        existingSessions={sessions}
        onGenerated={loadPlanner}
      />

      <AutoRebalanceModal
        isOpen={rebalanceOpen}
        onClose={() => setRebalanceOpen(false)}
        userId={user?.id}
        missedSessions={missedOrOverdueSessions}
        existingSessions={sessions}
        exams={exams}
        subjects={subjects}
        budgetPrefs={studyBudget}
        onApplied={loadPlanner}
      />

      <PlanAdaptationModal
        isOpen={adaptationOpen}
        onClose={() => setAdaptationOpen(false)}
        userId={user?.id}
        proposal={adaptationProposal}
        onApplied={loadPlanner}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Delete study session?"
        description="This scheduled study block will be removed from your planner."
        confirmLabel="Delete Session"
      />
    </DashboardLayout>
  );
}
