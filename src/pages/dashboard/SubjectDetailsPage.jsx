import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Clock,
  Diff,
  Edit3,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  LayoutGrid,
  ListChecks,
  Sparkles,
  StickyNote,
  Target,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ProgressBar,
  SegmentedTabs,
  SkeletonCard,
  SkeletonList,
} from '@/components/common';
import {
  QuizRunnerModal,
  SubjectFormModal,
  SyllabusUnitTree,
  SyllabusUpdateModal,
  TopicMaterialsModal,
  TopicRecallModal,
} from '@/components/subjects';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ROUTES } from '@/lib/constants';
import { deleteSubject, fetchSubjectById } from '@/services/subjectService';
import { formatCountdown } from '@/utils/dateUtils';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

export default function SubjectDetailsPage() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [subject, setSubject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [updateSyllabusOpen, setUpdateSyllabusOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [materialsTopic, setMaterialsTopic] = useState(null);
  const [recallTopic, setRecallTopic] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const allTopics = useMemo(
    () =>
      (subject?.units || []).flatMap((u) =>
        (u.topics || []).map((t) => ({
          ...t,
          unitNumber: u.unit_number,
          unitTitle: u.title,
        }))
      ),
    [subject]
  );

  const loadSubject = useCallback(async () => {
    if (!user?.id || !subjectId) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchSubjectById(user.id, subjectId);
      setSubject(data);
    } catch (err) {
      setError(err?.message || 'Could not load subject details.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, subjectId]);

  useEffect(() => {
    loadSubject();
  }, [loadSubject]);

  const handleDeleteSubject = async () => {
    if (!subject) return;
    setDeleting(true);
    try {
      await deleteSubject(subject.id, user?.id);
      toast.success('Subject deleted', `${subject.name} removed.`);
      navigate(ROUTES.SUBJECTS, { replace: true });
    } catch (err) {
      toast.error('Delete failed', err?.message || 'Could not delete subject.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title={subject?.name || 'Subject Details'}
      subtitle={
        subject?.subject_code
          ? `${subject.subject_code}${subject.semester ? ` · ${subject.semester}` : ''}`
          : 'Syllabus breakdown, progress, and notes.'
      }
      rightActions={
        subject && (
          <div className="flex items-center gap-2">
            {subject.totalTopics > 0 && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={Diff}
                onClick={() => setUpdateSyllabusOpen(true)}
              >
                Update Syllabus
              </Button>
            )}
            {subject.totalTopics > 0 && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={HelpCircle}
                onClick={() => setQuizOpen(true)}
              >
                Quiz
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              leftIcon={Edit3}
              onClick={() => setEditOpen(true)}
            >
              Edit
            </Button>
            <Button
              variant="danger"
              size="sm"
              leftIcon={Trash2}
              aria-label="Delete subject"
              onClick={() => setDeleteOpen(true)}
            >
              <span className="hidden sm:inline">Delete</span>
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-6">
        <Link
          to={ROUTES.SUBJECTS}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary transition-colors hover:text-primary sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Subjects
        </Link>

        {loading ? (
          <div className="space-y-6">
            <SkeletonCard lines={4} />
            <SkeletonList count={3} />
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load subject"
            description={error}
            onRetry={loadSubject}
          />
        ) : !subject ? (
          <EmptyState
            title="Subject not found"
            description="This subject may have been removed or is unavailable."
            actionLabel="Return to Subjects"
            onAction={() => navigate(ROUTES.SUBJECTS)}
          />
        ) : (
          <>
            {/* Subject Overview Card */}
            <Card padding="none" className="overflow-hidden">
              <div
                style={{ backgroundColor: subject.color }}
                className="h-1.5 w-full"
              />
              <CardContent className="space-y-5 p-4 sm:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {subject.subject_code && (
                        <Badge variant="primary" size="sm">
                          {subject.subject_code}
                        </Badge>
                      )}
                      {subject.semester && (
                        <Badge variant="neutral" size="sm">
                          {subject.semester}
                        </Badge>
                      )}
                      <Badge
                        variant={getPriorityBadgeVariant(subject.priority?.level)}
                        size="sm"
                        dot
                      >
                        {subject.priority?.level} Priority
                      </Badge>
                      <Badge variant="accent" size="sm">
                        {subject.difficulty}
                      </Badge>
                    </div>
                    <h2 className="font-display text-xl font-bold text-primary sm:text-2xl">
                      {subject.name}
                    </h2>
                    <p className="text-xs text-text-secondary sm:text-sm">
                      {subject.priority?.reason} —{' '}
                      <span className="font-medium text-accent">
                        {subject.priority?.recommendation}
                      </span>
                    </p>
                  </div>

                  {/* Mini Stat Tiles */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:shrink-0">
                    <div className="rounded-xl border border-border/80 bg-bg-subtle/50 px-3 py-3 text-center">
                      <p className="tabular-nums font-display text-lg font-bold text-primary">
                        {subject.completedTopics}/{subject.totalTopics}
                      </p>
                      <p className="text-[11px] text-text-muted">Topics Done</p>
                    </div>
                    <div className="rounded-xl border border-border/80 bg-bg-subtle/50 px-3 py-3 text-center">
                      <p className="tabular-nums font-display text-lg font-bold text-warning">
                        {subject.revisionTopics}
                      </p>
                      <p className="text-[11px] text-text-muted">Revision</p>
                    </div>
                    <div className="rounded-xl border border-border/80 bg-bg-subtle/50 px-3 py-3 text-center">
                      <p className="tabular-nums font-display text-lg font-bold text-primary">
                        {subject.totalStudyHours}h
                      </p>
                      <p className="text-[11px] text-text-muted">Studied</p>
                    </div>
                    <div className="rounded-xl border border-border/80 bg-bg-subtle/50 px-3 py-3 text-center">
                      <p className="tabular-nums font-display text-lg font-bold text-accent">
                        {subject.confidence_level}/5
                      </p>
                      <p className="text-[11px] text-text-muted">Confidence</p>
                    </div>
                  </div>
                </div>

                <ProgressBar
                  label="Overall Subject Syllabus Mastery"
                  value={subject.completionPercentage}
                  customColor={subject.color}
                  showPercentage
                  size="md"
                />

                {activeTab === 'overview' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-4 text-xs text-text-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-text-muted" />
                        Exam:{' '}
                        <strong className="text-primary">
                          {subject.effectiveExamDate
                            ? `${subject.effectiveExamDate} (${formatCountdown(
                                subject.daysRemaining
                              )})`
                            : 'Not scheduled'}
                        </strong>
                      </span>
                      {subject.target_grade && (
                        <span className="inline-flex items-center gap-1.5">
                          <Target className="h-3.5 w-3.5 text-text-muted" />
                          Target Grade:{' '}
                          <strong className="text-primary">
                            {subject.target_grade}
                          </strong>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5">
                        <GraduationCap className="h-3.5 w-3.5 text-text-muted" />
                        Units Created:{' '}
                        <strong className="text-primary">
                          {subject.units.length}
                          {subject.total_units > 0
                            ? ` / ${subject.total_units}`
                            : ''}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-text-muted" />
                        Remaining Topics:{' '}
                        <strong className="text-primary">
                          {subject.pendingTopics}
                        </strong>
                      </span>
                    </div>

                    {subject.notes && (
                      <div className="flex items-start gap-2 rounded-xl border border-border bg-bg p-3 text-xs leading-relaxed text-text-secondary">
                        <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                        <span>{subject.notes}</span>
                      </div>
                    )}

                    {(subject.credits ||
                      subject.marks_distribution?.summary ||
                      subject.course_outcomes?.length > 0) && (
                      <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 text-xs sm:grid-cols-2">
                        {subject.credits && (
                          <div className="rounded-xl border border-border bg-bg/60 p-3">
                            <p className="font-semibold text-primary">Credits &amp; Assessment</p>
                            <p className="mt-1 text-text-secondary">
                              Credits: <strong>{subject.credits}</strong>
                              {subject.marks_distribution?.summary
                                ? ` · ${subject.marks_distribution.summary}`
                                : ''}
                            </p>
                          </div>
                        )}
                        {Array.isArray(subject.course_outcomes) &&
                          subject.course_outcomes.length > 0 && (
                            <div className="rounded-xl border border-border bg-bg/60 p-3">
                              <p className="font-semibold text-primary">
                                Course Outcomes ({subject.course_outcomes.length})
                              </p>
                              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-text-secondary">
                                {subject.course_outcomes.slice(0, 4).map((co, i) => (
                                  <li key={i}>{co}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 5-Tab Workspace Switcher */}
            <SegmentedTabs
              ariaLabel="Subject workspace tabs"
              activeTab={activeTab}
              onChange={setActiveTab}
              tabs={[
                { id: 'overview', label: 'Overview', icon: LayoutGrid },
                { id: 'syllabus', label: 'Syllabus', count: subject.totalTopics, icon: ListChecks },
                { id: 'learning', label: 'Learning', icon: BookOpen },
                { id: 'practice', label: 'Practice', icon: HelpCircle },
                { id: 'resources', label: 'Resources', icon: FolderOpen },
              ]}
            />

            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                <Card>
                  <CardContent className="space-y-3 p-5">
                    <h3 className="font-display text-sm font-bold text-primary">
                      Focus &amp; Weak Areas
                    </h3>
                    {allTopics.filter(
                      (t) => t.status === 'Needs Revision' || t.status !== 'Completed'
                    ).length === 0 ? (
                      <p className="text-xs text-text-secondary">
                        All syllabus topics are completed! Head to Practice to run a mock quiz.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {allTopics
                          .filter(
                            (t) => t.status === 'Needs Revision' || t.status !== 'Completed'
                          )
                          .slice(0, 5)
                          .map((topic) => (
                            <div
                              key={topic.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-bg px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-primary">
                                  {topic.title}
                                </p>
                                <p className="text-[11px] text-text-muted">
                                  Unit {topic.unitNumber}: {topic.unitTitle}
                                </p>
                              </div>
                              <Badge
                                variant={
                                  topic.status === 'Needs Revision' ? 'warning' : 'neutral'
                                }
                                size="sm"
                              >
                                {topic.status}
                              </Badge>
                            </div>
                          ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="space-y-3 p-5">
                    <h3 className="font-display text-sm font-bold text-primary">
                      Quick Actions
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={ListChecks}
                        onClick={() => setActiveTab('syllabus')}
                        className="justify-start"
                      >
                        Manage Syllabus
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={HelpCircle}
                        disabled={subject.totalTopics === 0}
                        onClick={() => setQuizOpen(true)}
                        className="justify-start"
                      >
                        Run Subject Quiz
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={Diff}
                        disabled={subject.totalTopics === 0}
                        onClick={() => setUpdateSyllabusOpen(true)}
                        className="justify-start"
                      >
                        Update Syllabus
                      </Button>
                      <Link to={ROUTES.DOCUMENTS}>
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={FolderOpen}
                          fullWidth
                          className="justify-start"
                        >
                          Open Document Library
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'syllabus' && (
              <SyllabusUnitTree subject={subject} onRefresh={loadSubject} />
            )}

            {activeTab === 'learning' && (
              <Card>
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="font-display text-sm font-bold text-primary">
                        Topic Learning Materials &amp; Notes
                      </h3>
                      <p className="text-xs text-text-secondary">
                        Generate or review notes, flashcards, formula sheets, and exam answers for any topic.
                      </p>
                    </div>
                  </div>
                  {allTopics.length === 0 ? (
                    <p className="text-xs text-text-muted">
                      Add syllabus units and topics first in the Syllabus tab.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {allTopics.map((topic) => (
                        <div
                          key={topic.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border bg-bg p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-primary">
                              {topic.title}
                            </p>
                            <p className="text-[11px] text-text-muted">
                              Unit {topic.unitNumber} · {topic.estimated_duration || 30}m
                            </p>
                          </div>
                          <Button
                            size="xs"
                            variant="outline"
                            leftIcon={Sparkles}
                            onClick={() => setMaterialsTopic(topic)}
                          >
                            Materials
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {activeTab === 'practice' && (
              <Card>
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="font-display text-sm font-bold text-primary">
                        Practice Questions &amp; Quizzes
                      </h3>
                      <p className="text-xs text-text-secondary">
                        Launch a subject-wide MCQ quiz or practice active recall questions per topic.
                      </p>
                    </div>
                    {subject.totalTopics > 0 && (
                      <Button
                        size="sm"
                        variant="primary"
                        leftIcon={HelpCircle}
                        onClick={() => setQuizOpen(true)}
                      >
                        Start Subject Quiz
                      </Button>
                    )}
                  </div>
                  {allTopics.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {allTopics.map((topic) => (
                        <div
                          key={topic.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border bg-bg p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-primary">
                              {topic.title}
                            </p>
                            <p className="text-[11px] text-text-muted">
                              Unit {topic.unitNumber} · {topic.difficulty}
                            </p>
                          </div>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => setRecallTopic(topic)}
                          >
                            Question Bank
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {activeTab === 'resources' && (
              <Card>
                <CardContent className="space-y-4 p-5 text-xs">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <h3 className="font-display text-sm font-bold text-primary">
                      Course References &amp; Practical Work
                    </h3>
                    <Link to={ROUTES.DOCUMENTS}>
                      <Button size="xs" variant="outline" leftIcon={FolderOpen}>
                        Open Document Library
                      </Button>
                    </Link>
                  </div>
                  {(!subject.reference_materials?.length && !subject.practical_work?.length) ? (
                    <p className="text-text-secondary">
                      No reference textbooks or practical work items extracted yet. Upload documents in Learning Library or via Update Syllabus.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {Array.isArray(subject.reference_materials) &&
                        subject.reference_materials.length > 0 && (
                          <div className="rounded-xl border border-border bg-bg p-3.5">
                            <p className="font-semibold text-primary">
                              Reference Materials ({subject.reference_materials.length})
                            </p>
                            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-text-secondary">
                              {subject.reference_materials.map((ref, i) => (
                                <li key={i}>{ref}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {Array.isArray(subject.practical_work) &&
                        subject.practical_work.length > 0 && (
                          <div className="rounded-xl border border-border bg-bg p-3.5">
                            <p className="font-semibold text-primary">
                              Practical Work ({subject.practical_work.length})
                            </p>
                            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-text-secondary">
                              {subject.practical_work.map((pw, i) => (
                                <li key={i}>{pw}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      <QuizRunnerModal
        isOpen={quizOpen}
        onClose={() => setQuizOpen(false)}
        subject={subject}
        initialScopeType="subject"
        onCompleted={loadSubject}
      />

      <SubjectFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        userId={user?.id}
        subject={subject}
        onSaved={loadSubject}
      />

      <SyllabusUpdateModal
        isOpen={updateSyllabusOpen}
        onClose={() => setUpdateSyllabusOpen(false)}
        subject={subject}
        userId={user?.id}
        onApplied={loadSubject}
      />

      <TopicMaterialsModal
        isOpen={Boolean(materialsTopic)}
        onClose={() => setMaterialsTopic(null)}
        userId={user?.id}
        subject={subject}
        topic={materialsTopic}
      />

      <TopicRecallModal
        isOpen={Boolean(recallTopic)}
        onClose={() => setRecallTopic(null)}
        userId={user?.id}
        subjectId={subject?.id}
        topic={recallTopic}
        onRecallSaved={loadSubject}
      />

      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteSubject}
        isLoading={deleting}
        title="Delete this subject?"
        description={`Deleting "${subject?.name}" will permanently remove its syllabus units and topics.`}
        confirmLabel="Delete Subject"
      />
    </DashboardLayout>
  );
}
