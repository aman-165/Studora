import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Clock,
  GraduationCap,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  ErrorState,
  SkeletonCard,
  SkeletonList,
} from '@/components/common';
import {
  PrioritySubjectsCard,
  QuickAddExamModal,
  QuickAddSubjectModal,
  QuickAddTaskModal,
  RecommendedNextActionCard,
  StatCard,
  StudyActivityChart,
  StudyStreakCard,
  SyllabusProgressCard,
  TodaysStudyPlan,
  UpcomingExamsCard,
  WeakTopicsCard,
} from '@/components/dashboard';
import { PlanAdaptationModal } from '@/components/planner';
import { DueRevisionsCard } from '@/components/subjects';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ROUTES } from '@/lib/constants';
import {
  fetchDashboardOverview,
  toggleDashboardSessionComplete,
  toggleDashboardTaskComplete,
} from '@/services/dashboardService';
import {
  completeTopicRevision,
  updateTopic,
} from '@/services/subjectService';
import {
  formatCountdown,
  formatLongDate,
  getGreeting,
} from '@/utils/dateUtils';
import {
  generateStudyRecommendations,
  getRecommendationFeedbackMap,
  getSnoozedRecommendationIds,
  recordRecommendationFeedback,
  snoozeRecommendationId,
} from '@/utils/studyRecommendationEngine';
import {
  DASHBOARD_WIDGET_LABELS,
  DEFAULT_DASHBOARD_WIDGETS,
  getDashboardWidgetPrefs,
  getGamificationEnabled,
  saveDashboardWidgetPrefs,
} from '@/utils/gamificationAndWidgets';

export default function DashboardPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, profile } = useAuth();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [completingTaskId, setCompletingTaskId] = useState(null);
  const [revisingTopicId, setRevisingTopicId] = useState(null);
  const [completingRec, setCompletingRec] = useState(false);
  const [energyLevel, setEnergyLevel] = useState('Medium');
  const [recOffset, setRecOffset] = useState(0);
  const [snoozedIds, setSnoozedIds] = useState(() =>
    getSnoozedRecommendationIds(user?.id)
  );
  const [widgetPrefs, setWidgetPrefs] = useState(() =>
    getDashboardWidgetPrefs(user?.id)
  );
  const [customizingWidgets, setCustomizingWidgets] = useState(false);
  const [adaptationModalOpen, setAdaptationModalOpen] = useState(false);

  const [activeModal, setActiveModal] = useState(null); // 'subject' | 'task' | 'exam'

  useEffect(() => {
    setSnoozedIds(getSnoozedRecommendationIds(user?.id));
    setWidgetPrefs(getDashboardWidgetPrefs(user?.id));
    setRecOffset(0);
  }, [user?.id]);

  const loadDashboard = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchDashboardOverview(
        user.id,
        profile?.weekly_study_goal_hours || 18
      );
      setOverview(data);
    } catch (err) {
      setError(err?.message || 'Unable to load your dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, profile?.weekly_study_goal_hours]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleToggleTask = async (item) => {
    setCompletingTaskId(item.id);
    try {
      const updated =
        item.itemType === 'session'
          ? await toggleDashboardSessionComplete(item, user?.id)
          : await toggleDashboardTaskComplete(item, user?.id);
      toast.success(
        updated.status === 'Completed'
          ? item.itemType === 'session'
            ? 'Study session completed'
            : 'Task completed'
          : item.itemType === 'session'
            ? 'Study session reopened'
            : 'Task reopened',
        item.title
      );
      await loadDashboard();
    } catch (err) {
      toast.error('Update failed', err?.message || 'Could not update item.');
    } finally {
      setCompletingTaskId(null);
    }
  };

  const handleCompleteRevision = async (item, confidenceRating) => {
    setRevisingTopicId(item.id);
    try {
      const { plan } = await completeTopicRevision(item, {
        confidenceRating,
        examDate: item.examDate,
      });
      toast.success(
        'Revision recorded',
        plan.completedCycle
          ? `${item.title} completed the full spaced revision cycle.`
          : `Next revision for ${item.title} scheduled for ${plan.nextRevisionDate}.`
      );
      await loadDashboard();
    } catch (err) {
      toast.error('Revision update failed', err?.message || 'Please try again.');
    } finally {
      setRevisingTopicId(null);
    }
  };

  const studentName =
    profile?.full_name?.trim() ||
    user?.user_metadata?.full_name?.trim() ||
    user?.email?.split('@')[0] ||
    'Student';

  const visibleRecommendations = useMemo(() => {
    if (!overview) return [];
    const feedbackMap = getRecommendationFeedbackMap(user?.id);
    if (
      energyLevel === 'Medium' &&
      Object.keys(feedbackMap).length === 0 &&
      overview.studyRecommendations
    ) {
      const snoozedSet = new Set(snoozedIds);
      return (overview.studyRecommendations || []).filter(
        (rec) => !snoozedSet.has(rec.id)
      );
    }
    if (!overview.rawExams) {
      const snoozedSet = new Set(snoozedIds);
      return (overview.studyRecommendations || []).filter(
        (rec) => !snoozedSet.has(rec.id)
      );
    }
    return generateStudyRecommendations({
      subjects: overview.subjects || [],
      exams: overview.rawExams || [],
      tasks: overview.rawTasks || [],
      snoozedIds,
      energyLevel,
      feedbackMap,
    }).recommendations;
  }, [overview, snoozedIds, energyLevel, user?.id, recOffset]);

  const activeRecPosition =
    visibleRecommendations.length > 0
      ? recOffset % visibleRecommendations.length
      : 0;
  const activeRecommendation = visibleRecommendations[activeRecPosition] || null;

  const handleStartRecommendedStudy = (rec) => {
    if (!rec) {
      navigate(ROUTES.FOCUS);
      return;
    }
    navigate(ROUTES.FOCUS, {
      state: {
        subjectId: rec.subjectId,
        topicId: rec.topicId,
        topicTitle: rec.topicTitle,
        durationMinutes: rec.recommendedMinutes,
      },
    });
  };

  const handleCompleteRecommendation = async (rec) => {
    if (!rec?.topicId) return;
    setCompletingRec(true);
    try {
      if (rec.kind === 'revision') {
        const { plan } = await completeTopicRevision(
          {
            id: rec.topicId,
            revision_stage: rec.revisionStage || 0,
            examDate: rec.examDate,
          },
          { confidenceRating: 4, examDate: rec.examDate }
        );
        toast.success(
          'Revision completed',
          plan.completedCycle
            ? `${rec.topicTitle} completed its spaced revision cycle.`
            : `Next revision scheduled for ${plan.nextRevisionDate}.`
        );
      } else {
        await updateTopic(rec.topicId, { status: 'Completed' });
        toast.success('Topic completed', rec.topicTitle);
      }
      setRecOffset(0);
      await loadDashboard();
    } catch (err) {
      toast.error(
        'Could not update recommendation',
        err?.message || 'Please try again.'
      );
    } finally {
      setCompletingRec(false);
    }
  };

  const handleSnoozeRecommendation = (rec) => {
    if (!rec?.id) return;
    const next = snoozeRecommendationId(user?.id, rec.id);
    setSnoozedIds(next);
    setRecOffset(0);
    toast.info('Snoozed for today', `Hidden "${rec.topicTitle}" until tomorrow.`);
  };

  const handleToggleWidget = (key) => {
    setWidgetPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveDashboardWidgetPrefs(user?.id, next);
      return next;
    });
  };

  const handleResetWidgets = () => {
    const next = { ...DEFAULT_DASHBOARD_WIDGETS };
    setWidgetPrefs(next);
    saveDashboardWidgetPrefs(user?.id, next);
  };

  const greeting = getGreeting();
  const todayFormatted = formatLongDate();
  const topCriticalSubject = overview?.prioritySubjects?.find(
    (s) => s.priority?.level === 'Critical'
  );

  const rightAside = overview ? (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/80 bg-surface p-4 shadow-sm sm:p-4.5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-primary">Quick actions</p>
            <p className="mt-0.5 text-xs text-text-muted">Jump straight into what you need</p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent"><Sparkles className="h-4 w-4" /></span>
        </div>
      <Card padding="compact" className="border-0 bg-transparent p-0 shadow-none">
        <CardContent className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={Plus}
            onClick={() => setActiveModal('subject')}
            className="min-h-10 justify-start text-xs"
          >
            Add Subject
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={Plus}
            onClick={() => setActiveModal('task')}
            className="min-h-10 justify-start text-xs"
          >
            Add Task
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={CalendarPlus}
            onClick={() => setActiveModal('exam')}
            className="min-h-10 justify-start text-xs"
          >
            Add Exam
          </Button>
          <Button
            variant="accent"
            size="sm"
            leftIcon={Play}
            onClick={() => navigate(ROUTES.FOCUS)}
            className="min-h-10 justify-start text-xs"
          >
            Focus Timer
          </Button>
        </CardContent>
      </Card>
      </div>

      {widgetPrefs.streak && getGamificationEnabled(user?.id) && (
        <StudyStreakCard streak={overview.streak} />
      )}
      {widgetPrefs.prioritySubjects && (
        <PrioritySubjectsCard subjects={overview.prioritySubjects} />
      )}
      <WeakTopicsCard weakTopics={overview.weakTopics || []} />
    </div>
  ) : null;

  return (
    <DashboardLayout
      title="Overview"
      subtitle="What should I study today?"
      rightAside={rightAside}
      rightActions={
        <Button
          variant="primary"
          size="sm"
          leftIcon={Play}
          onClick={() => navigate(ROUTES.FOCUS)}
          className="hidden sm:inline-flex"
        >
          Start Focus
        </Button>
      }
    >
      {loading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </div>
          <SkeletonList count={4} />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load dashboard"
          description={error}
          onRetry={loadDashboard}
        />
      ) : (
        <div className="space-y-6 sm:space-y-7">
          {/* Welcome / page controls */}
          <div className="relative overflow-hidden rounded-2xl border border-accent-border/60 'bg-gradient-to-br' from-accent-soft/65 via-surface to-surface px-4 py-4 sm:px-5 sm:py-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-medium text-text-secondary">
                  {todayFormatted} <span className="mx-1.5 text-border">•</span> Your semester at a glance
                </p>
                <h2 className="mt-1.5 font-display text-xl font-bold tracking-tight text-primary sm:text-2xl">
                  {greeting}, {studentName} <span className="text-accent">👋</span>
                </h2>
                <p className="mt-1 max-w-xl text-xs leading-5 text-text-secondary sm:text-sm">
                  A small, focused step today is progress toward exam-ready.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              {overview.academicHealth && (
                <Badge variant={overview.academicHealth.tone} size="md">
                  Readiness Health: {overview.academicHealth.score}/100 ·{' '}
                  {overview.academicHealth.status}
                </Badge>
              )}
              <Button
                variant="outline"
                size="sm"
                leftIcon={SlidersHorizontal}
                onClick={() => setCustomizingWidgets((prev) => !prev)}
                aria-expanded={customizingWidgets}
                className="bg-surface/80"
              >
                Customize
              </Button>
              </div>
            </div>
          </div>

          {/* Dashboard Widget Customization Panel */}
          {customizingWidgets && (
            <Card padding="compact" className="border-accent-border/70 bg-surface shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-primary">
                    Choose what you see
                  </p>
                  <p className="text-xs text-text-secondary">
                    Show or hide dashboard sections to keep your home screen focused.
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetWidgets}
                  className="self-start sm:self-auto"
                >
                  Reset defaults
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {DASHBOARD_WIDGET_LABELS.map((item) => {
                  const enabled = Boolean(widgetPrefs[item.key]);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleToggleWidget(item.key)}
                      aria-pressed={enabled}
                      className={
                        enabled
                          ? 'inline-flex items-center gap-1.5 rounded-lg border border-accent-border bg-accent-soft px-2.5 py-1.5 text-xs font-medium text-accent transition-colors'
                          : 'inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text-muted transition-colors hover:text-primary'
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Approval-Gated Plan Adaptation Catch-Up Banner */}
          {overview.adaptationProposal?.needsAdaptation && (
            <Card
              padding="compact"
              className="border-warning-border/70 bg-warning-soft/25"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="warning" size="sm">
                      Plan Adaptation Suggested
                    </Badge>
                    <span className="text-xs font-semibold text-primary">
                      {overview.adaptationProposal.proposedChanges.length} proposed schedule update(s)
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary">
                    {overview.adaptationProposal.triggers.join(' · ')}
                  </p>
                </div>
                <Button
                  variant="accent"
                  size="sm"
                  leftIcon={Sparkles}
                  onClick={() => setAdaptationModalOpen(true)}
                  className="shrink-0 self-start sm:self-center"
                >
                  Review &amp; Approve Plan
                </Button>
              </div>
            </Card>
          )}

          {/* Critical Priority Alert Banner */}
          {topCriticalSubject && (
            <Card
              padding="compact"
              className="border-danger-border/70 bg-danger-soft/25"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-danger text-text-inverse">
                    <AlertTriangle className="h-4.5 w-4.5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="danger" size="sm">
                        {topCriticalSubject.priority.headline}
                      </Badge>
                      <span className="text-xs font-semibold text-primary">
                        {topCriticalSubject.name}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-primary sm:text-sm">
                      {topCriticalSubject.priority.warningMessage}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-accent">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      {topCriticalSubject.priority.recommendation}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  <Link to={`/subjects/${topCriticalSubject.id}`}>
                    <Button variant="outline" size="sm">
                      View Syllabus
                    </Button>
                  </Link>
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={Play}
                    onClick={() =>
                      navigate(ROUTES.FOCUS, {
                        state: {
                          subjectId: topCriticalSubject.id,
                          topicTitle: topCriticalSubject.priority.recommendation,
                        },
                      })
                    }
                  >
                    Start Study
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {/* What Should I Study Now? Recommendation Engine */}
          {widgetPrefs.recommendation && (
            <div className="rounded-2xl border border-accent-border/60 bg-accent-soft/20 p-2 sm:p-2.5">
            <RecommendedNextActionCard
              recommendation={activeRecommendation}
              totalCandidates={visibleRecommendations.length}
              currentPosition={activeRecPosition}
              energyLevel={energyLevel}
              onChangeEnergy={(lvl) => {
                setEnergyLevel(lvl);
                setRecOffset(0);
              }}
              onStartStudying={handleStartRecommendedStudy}
              onChangeRecommendation={() => setRecOffset((prev) => prev + 1)}
              onMarkCompleted={handleCompleteRecommendation}
              onSnooze={handleSnoozeRecommendation}
              onFeedback={(rec, feedbackType) => {
                recordRecommendationFeedback(user?.id, rec.id, feedbackType);
                setRecOffset((prev) => prev + 1);
                toast.success('Feedback saved', 'Future recommendations will adapt to your preference.');
              }}
              busy={completingRec}
              hasSubjects={(overview?.subjects?.length || 0) > 0}
              onAddSubject={() => setActiveModal('subject')}
            />
            </div>
          )}

          {/* At-a-glance metrics */}
          {widgetPrefs.kpis && (
            <section aria-label="Study overview metrics" className="space-y-3.5">
              <div className="flex items-end justify-between gap-3 px-0.5">
                <div>
                  <h3 className="font-display text-base font-semibold text-primary">Semester overview</h3>
                  <p className="mt-0.5 text-xs text-text-muted">A few useful numbers to keep you on track</p>
                </div>
              </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                index={0}
                label="Total Subjects"
                value={overview.stats.totalSubjects}
                subtext={
                  overview.stats.totalSubjects > 0
                    ? 'Active this semester'
                    : 'Add your first subject'
                }
                icon={BookOpen}
                tone="primary"
              />
              <StatCard
                index={1}
                label="Syllabus Completion"
                value={`${overview.stats.overallSyllabusPercentage}%`}
                progress={overview.stats.overallSyllabusPercentage}
                subtext={`${overview.stats.completedTopics} of ${overview.stats.totalTopics} topics done`}
                icon={CheckCircle2}
                tone="success"
              />
              <StatCard
                index={2}
                label="Study Hours This Week"
                value={`${overview.stats.studyHoursThisWeek}h`}
                progress={Math.min(
                  100,
                  Math.round(
                    (overview.stats.studyHoursThisWeek /
                      overview.stats.weeklyGoalHours) *
                      100
                  )
                )}
                subtext={`Goal: ${overview.stats.weeklyGoalHours}h weekly`}
                icon={Clock}
                tone="accent"
              />
              <StatCard
                index={3}
                label="Upcoming Exams"
                value={overview.stats.upcomingExamsCount}
                subtext={
                  overview.stats.nextExamDays !== null
                    ? `Next: ${formatCountdown(overview.stats.nextExamDays)}`
                    : 'No exams scheduled'
                }
                icon={GraduationCap}
                tone={
                  overview.stats.nextExamDays !== null &&
                  overview.stats.nextExamDays <= 5
                    ? 'danger'
                    : 'warning'
                }
              />
            </div>
            </section>
          )}

          {/* Today's Schedule & Upcoming Exams */}
          {(widgetPrefs.todaysPlan || widgetPrefs.examsAndSyllabus) && (
            <section aria-label="Today and upcoming" className="space-y-3.5">
              <div className="px-0.5">
                <h3 className="font-display text-base font-semibold text-primary">Today's plan</h3>
                <p className="mt-0.5 text-xs text-text-muted">Study sessions and upcoming deadlines</p>
              </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {widgetPrefs.todaysPlan && (
                <TodaysStudyPlan
                  tasks={overview.todaysTasks}
                  onToggleComplete={handleToggleTask}
                  onAddTask={() => setActiveModal('task')}
                  completingId={completingTaskId}
                />
              )}
              {widgetPrefs.examsAndSyllabus && (
                <UpcomingExamsCard
                  exams={overview.upcomingExams}
                  onAddExam={() => setActiveModal('exam')}
                />
              )}
            </div>
            </section>
          )}

          {/* Continue learning */}
          {(widgetPrefs.dueRevisions || widgetPrefs.examsAndSyllabus) && (
            <section aria-label="Continue learning" className="space-y-3.5">
              <div className="px-0.5">
                <h3 className="font-display text-base font-semibold text-primary">Keep your momentum</h3>
                <p className="mt-0.5 text-xs text-text-muted">Revisions and syllabus progress that need your attention</p>
              </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {widgetPrefs.dueRevisions && (
                <DueRevisionsCard
                  revisions={overview.dueRevisions || []}
                  busyId={revisingTopicId}
                  onCompleteRevision={handleCompleteRevision}
                  emptyCompact
                />
              )}
              {widgetPrefs.examsAndSyllabus && (
                <SyllabusProgressCard
                  subjects={overview.subjects}
                  onAddSubject={() => setActiveModal('subject')}
                />
              )}
            </div>
            </section>
          )}

          {/* Weekly study insights */}
          {widgetPrefs.weeklyChart && (
            <section aria-label="Weekly study insights" className="space-y-3.5">
              <div className="px-0.5">
                <h3 className="font-display text-base font-semibold text-primary">Your study rhythm</h3>
                <p className="mt-0.5 text-xs text-text-muted">Build consistency, one session at a time</p>
              </div>
              <StudyActivityChart data={overview.weeklyActivity} />
            </section>
          )}
        </div>
      )}

      {/* Quick Action Modals */}
      <QuickAddSubjectModal
        isOpen={activeModal === 'subject'}
        onClose={() => setActiveModal(null)}
        userId={user?.id}
        onCreated={loadDashboard}
      />
      <QuickAddTaskModal
        isOpen={activeModal === 'task'}
        onClose={() => setActiveModal(null)}
        userId={user?.id}
        subjects={overview?.subjects || []}
        onCreated={loadDashboard}
      />
      <QuickAddExamModal
        isOpen={activeModal === 'exam'}
        onClose={() => setActiveModal(null)}
        userId={user?.id}
        subjects={overview?.subjects || []}
        onCreated={loadDashboard}
      />
      <PlanAdaptationModal
        isOpen={adaptationModalOpen}
        onClose={() => setAdaptationModalOpen(false)}
        userId={user?.id}
        proposal={overview?.adaptationProposal}
        onApplied={loadDashboard}
      />
    </DashboardLayout>
  );
}
