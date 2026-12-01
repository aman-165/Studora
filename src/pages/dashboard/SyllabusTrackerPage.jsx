import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, BookOpen, ListChecks, Plus, RotateCcw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  PageHeader,
  ProgressBar,
  Select,
  SkeletonCard,
  SkeletonList,
} from '@/components/common';
import {
  DueRevisionsCard,
  SubjectFormModal,
  SyllabusUnitTree,
} from '@/components/subjects';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ROUTES } from '@/lib/constants';
import {
  completeTopicRevision,
  fetchSubjectsWithDetails,
  updateTopic,
} from '@/services/subjectService';
import { cn } from '@/utils/cn';
import { toLocalDateString } from '@/utils/dateUtils';
import { isRevisionDue } from '@/utils/revisionScheduler';
import { detectForgottenTopics } from '@/utils/topicMastery';

export default function SyllabusTrackerPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
  const [revisingTopicId, setRevisingTopicId] = useState(null);

  const loadSyllabus = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchSubjectsWithDetails(user.id);
      setSubjects(data);
      setSelectedSubjectId((prev) => {
        if (prev && data.some((s) => s.id === prev)) return prev;
        return data[0]?.id || '';
      });
    } catch (err) {
      setError(err?.message || 'Unable to load syllabus tracker.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadSyllabus();
  }, [loadSyllabus]);

  const totals = useMemo(() => {
    const totalTopics = subjects.reduce((sum, s) => sum + s.totalTopics, 0);
    const completedTopics = subjects.reduce(
      (sum, s) => sum + s.completedTopics,
      0
    );
    const revisionTopics = subjects.reduce(
      (sum, s) => sum + s.revisionTopics,
      0
    );
    const inProgressTopics = subjects.reduce(
      (sum, s) => sum + s.inProgressTopics,
      0
    );
    const overallPct =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    return {
      totalTopics,
      completedTopics,
      revisionTopics,
      inProgressTopics,
      overallPct,
    };
  }, [subjects]);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || subjects[0] || null,
    [subjects, selectedSubjectId]
  );

  const dueRevisions = useMemo(() => {
    const todayStr = toLocalDateString(new Date());
    const list = [];
    for (const subj of subjects) {
      for (const unit of subj.units || []) {
        for (const topic of unit.topics || []) {
          if (isRevisionDue(topic, todayStr)) {
            list.push({
              ...topic,
              subjectId: subj.id,
              subjectName: subj.name,
              subjectColor: subj.color || '#2563EB',
              unitNumber: unit.unit_number,
              examDate: subj.effectiveExamDate || null,
            });
          }
        }
      }
    }
    return list;
  }, [subjects]);

  const forgottenTopics = useMemo(
    () => detectForgottenTopics(subjects).slice(0, 6),
    [subjects]
  );

  const handleFlagForgottenTopic = async (topic) => {
    setRevisingTopicId(topic.id);
    try {
      await updateTopic(topic.id, { status: 'Needs Revision' });
      toast.success('Flagged for revision', topic.title);
      await loadSyllabus();
    } catch (err) {
      toast.error('Update failed', err?.message || 'Could not flag topic.');
    } finally {
      setRevisingTopicId(null);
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
      await loadSyllabus();
    } catch (err) {
      toast.error('Revision update failed', err?.message || 'Please try again.');
    } finally {
      setRevisingTopicId(null);
    }
  };

  return (
    <DashboardLayout
      title="Syllabus Tracker"
      subtitle="Visual unit-by-unit and topic-by-topic completion across every subject."
      rightActions={
        <Button
          variant="outline"
          size="sm"
          leftIcon={Plus}
          onClick={() => setAddSubjectOpen(true)}
        >
          Add Subject
        </Button>
      }
    >
      {loading ? (
        <div className="space-y-6">
          <SkeletonCard lines={3} />
          <SkeletonList count={4} />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load syllabus"
          description={error}
          onRetry={loadSyllabus}
        />
      ) : subjects.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="Add a subject to start tracking syllabus"
          description="Your syllabus units and topics live inside subjects. Create your first subject to begin."
          actionLabel="Add First Subject"
          onAction={() => setAddSubjectOpen(true)}
        />
      ) : (
        <div className="space-y-6">
          <PageHeader
            title="Syllabus & Revision"
            description="See your semester progress, review topics due today, and keep each unit moving."
            actions={
              <Button
                variant="primary"
                size="sm"
                leftIcon={Plus}
                onClick={() => setAddSubjectOpen(true)}
              >
                Add Subject
              </Button>
            }
          />
          {/* Overall Progress Summary Card */}
          <Card>
            <CardHeader
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={BookOpen}
                  onClick={() => navigate(ROUTES.SUBJECTS)}
                >
                  All Subjects
                </Button>
              }
            >
              <CardTitle>Overall Semester Syllabus Progress</CardTitle>
              <CardDescription>
                {totals.completedTopics} of {totals.totalTopics} total topics
                completed across {subjects.length} subject
                {subjects.length === 1 ? '' : 's'}.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <ProgressBar
                label="Combined Syllabus Completion"
                value={totals.overallPct}
                variant={totals.overallPct >= 80 ? 'success' : 'accent'}
                showPercentage
                size="lg"
              />

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-3">
                  <p className="text-[11px] font-medium text-text-muted">
                    Total Topics
                  </p>
                  <p className="mt-0.5 tabular-nums font-display text-lg font-bold text-primary">
                    {totals.totalTopics}
                  </p>
                </div>
                <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-3">
                  <p className="text-[11px] font-medium text-text-muted">
                    Completed
                  </p>
                  <p className="mt-0.5 tabular-nums font-display text-lg font-bold text-success">
                    {totals.completedTopics}
                  </p>
                </div>
                <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-3">
                  <p className="text-[11px] font-medium text-text-muted">
                    In Progress
                  </p>
                  <p className="mt-0.5 tabular-nums font-display text-lg font-bold text-accent">
                    {totals.inProgressTopics}
                  </p>
                </div>
                <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-3">
                  <p className="text-[11px] font-medium text-text-muted">
                    Needs Revision
                  </p>
                  <p className="mt-0.5 tabular-nums font-display text-lg font-bold text-warning">
                    {totals.revisionTopics}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Spaced Revision Queue */}
          <DueRevisionsCard
            revisions={dueRevisions}
            busyId={revisingTopicId}
            onCompleteRevision={handleCompleteRevision}
          />

          {/* Forgotten / Decaying Topics Alert */}
          {forgottenTopics.length > 0 && (
            <Card padding="compact" className="border-warning-border bg-warning-soft/35">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4.5 w-4.5 text-warning" />
                  <CardTitle>At Risk of Forgetting</CardTitle>
                </div>
                <CardDescription>
                  Completed topics with low confidence or no recent spaced revision.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {forgottenTopics.map((topic) => (
                  <div
                    key={topic.id}
                    className="flex flex-col gap-2 rounded-lg border border-warning-border/70 bg-surface px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-primary">
                          {topic.title}
                        </span>
                        <Badge variant="neutral" size="sm">
                          {topic.subjectName} · Unit {topic.unitNumber}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-text-secondary">
                        {topic.mastery.decayReason}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={RotateCcw}
                      isLoading={revisingTopicId === topic.id}
                      onClick={() => handleFlagForgottenTopic(topic)}
                    >
                      Flag Revision
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Subject Switcher */}
          <Card padding="compact">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="hidden sm:flex sm:flex-wrap sm:gap-2">
                {subjects.map((subject) => {
                  const active = subject.id === activeSubject?.id;
                  return (
                    <button
                      key={subject.id}
                      type="button"
                      onClick={() => setSelectedSubjectId(subject.id)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                        active
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-border bg-surface text-text-secondary hover:bg-bg-subtle hover:text-primary'
                      )}
                    >
                      <span
                        style={{ backgroundColor: subject.color }}
                        className="h-2 w-2 rounded-full"
                      />
                      <span>{subject.name}</span>
                      <span className="tabular-nums opacity-75">
                        {subject.completionPercentage}%
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="w-full sm:hidden">
                <Select
                  label="Select Subject"
                  value={activeSubject?.id || ''}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  options={subjects.map((s) => ({
                    value: s.id,
                    label: `${s.name} (${s.completionPercentage}%)`,
                  }))}
                />
              </div>
            </div>
          </Card>

          {/* Active Subject Unit & Topic Tree */}
          {activeSubject && (
            <SyllabusUnitTree subject={activeSubject} onRefresh={loadSyllabus} />
          )}
        </div>
      )}

      <SubjectFormModal
        isOpen={addSubjectOpen}
        onClose={() => setAddSubjectOpen(false)}
        userId={user?.id}
        onSaved={loadSyllabus}
      />
    </DashboardLayout>
  );
}
