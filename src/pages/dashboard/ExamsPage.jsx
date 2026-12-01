import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, FileUp, GraduationCap, Plus, Search } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Select,
  SkeletonCard,
} from '@/components/common';
import {
  ExamCard,
  ExamFormModal,
  ExamModeModal,
  ImportExamPaperModal,
} from '@/components/exams';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { deleteExam, fetchExamsWorkspace } from '@/services/examService';
import { cn } from '@/utils/cn';

const TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
  { id: 'all', label: 'All exams' },
];

export default function ExamsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [tab, setTab] = useState('upcoming');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');

  const [examModal, setExamModal] = useState({ open: false, exam: null });
  const [importPaperOpen, setImportPaperOpen] = useState(false);
  const [examModeTarget, setExamModeTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadExams = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchExamsWorkspace(user.id);
      setExams(data.exams);
      setSubjects(data.subjects);
    } catch (err) {
      setError(err?.message || 'Unable to load exams.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const metrics = useMemo(() => {
    const upcoming = exams.filter(
      (e) => e.daysRemaining !== null && e.daysRemaining >= 0
    );
    const within7Days = upcoming.filter((e) => e.daysRemaining <= 7);
    const highRisk = upcoming.filter(
      (e) =>
        e.priority?.level === 'Critical' ||
        e.riskPrediction?.category === 'Critical' ||
        e.riskPrediction?.category === 'At Risk' ||
        e.warnings?.some((w) => w.type === 'high_risk')
    );
    const avgReadiness =
      upcoming.length > 0
        ? Math.round(
            upcoming.reduce(
              (sum, e) =>
                sum + (e.readiness?.readinessScore ?? e.completionPercentage),
              0
            ) / upcoming.length
          )
        : 0;

    return {
      upcomingCount: upcoming.length,
      within7Count: within7Days.length,
      highRiskCount: highRisk.length,
      avgReadiness,
    };
  }, [exams]);

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exams.filter((e) => {
      const isUpcoming = e.daysRemaining !== null && e.daysRemaining >= 0;
      const matchesTab =
        tab === 'all' ? true : tab === 'upcoming' ? isUpcoming : !isUpcoming;

      const matchesSearch =
        !q ||
        e.exam_name.toLowerCase().includes(q) ||
        e.subjectName.toLowerCase().includes(q);

      const matchesType = typeFilter === 'All' || e.exam_type === typeFilter;

      return matchesTab && matchesSearch && matchesType;
    });
  }, [exams, tab, searchQuery, typeFilter]);

  const tabCounts = useMemo(() => {
    const upcoming = exams.filter((e) => e.daysRemaining !== null && e.daysRemaining >= 0).length;
    return { upcoming, past: exams.length - upcoming, all: exams.length };
  }, [exams]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteExam(deleteTarget.id, user?.id);
      toast.success('Exam deleted', deleteTarget.exam_name);
      setDeleteTarget(null);
      await loadExams();
    } catch (err) {
      toast.error('Delete failed', err?.message || 'Could not delete exam.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title="Exams"
      subtitle="Keep exam dates, preparation progress, and priorities in one clear place."
      rightActions={
        <Button
          variant="primary"
          size="sm"
          leftIcon={Plus}
          onClick={() => setExamModal({ open: true, exam: null })}
          className="hidden sm:inline-flex"
        >
          Add Exam
        </Button>
      }
    >
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          title="Your exam schedule"
          description="Know what is coming up, how prepared you are, and what to focus on next."
          actions={
            <>
              {subjects.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={FileUp}
                  onClick={() => setImportPaperOpen(true)}
                >
                  Import Exam Paper
                </Button>
              )}
              <Button
                variant="primary"
                size="sm"
                leftIcon={Plus}
                onClick={() => setExamModal({ open: true, exam: null })}
              >
                Add Exam
              </Button>
            </>
          }
        />
        {/* Metrics Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Card padding="compact">
            <p className="text-xs font-medium text-text-muted">Upcoming</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-primary">
              {metrics.upcomingCount}
            </p>
          </Card>
          <Card padding="compact">
            <p className="text-xs font-medium text-text-muted">Coming up soon</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-warning">
              {metrics.within7Count}
            </p>
          </Card>
          <Card padding="compact">
            <p className="text-xs font-medium text-text-muted">Needs attention</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-danger">
              {metrics.highRiskCount}
            </p>
          </Card>
          <Card padding="compact">
            <p className="text-xs font-medium text-text-muted">Average readiness</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-success">
              {metrics.avgReadiness}%
            </p>
          </Card>
        </div>

        {/* Needs attention Alert */}
        {!loading && metrics.highRiskCount > 0 && (
          <Card padding="compact" className="border-danger-border bg-danger-soft/40">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-danger" />
              <div>
                <p className="text-sm font-semibold text-primary">
                  {metrics.highRiskCount} high-risk exam
                  {metrics.highRiskCount > 1 ? 's' : ''} require immediate focus
                </p>
                <p className="text-xs text-text-secondary">
                  Exam dates are approaching with incomplete syllabus coverage.
                  Review pending topics and schedule focus sprints today.
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* Toolbar */}
        <Card padding="compact">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex max-w-full overflow-x-auto rounded-xl border border-border/80 bg-bg-subtle/60 p-1 self-start">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm',
                    tab === item.id
                      ? 'bg-surface text-primary shadow-xs'
                      : 'text-text-secondary hover:text-primary'
                  )}
                >
                  <span>{item.label}</span>
                  <span className={cn(
                    'ml-1 rounded-md px-1.5 py-0.5 text-[10px] tabular-nums',
                    tab === item.id ? 'bg-bg-subtle text-primary' : 'bg-transparent text-text-muted'
                  )}>{tabCounts[item.id]}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 'lg:w-[420px]'">
              <Input
                placeholder="Search exams or subjects..."
                leftIcon={Search}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Select
                aria-label="Filter by exam type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                options={[
                  { value: 'All', label: 'All types' },
                  ...['Quiz', 'Midterm', 'Final', 'Practical', 'Other'].map(
                    (t) => ({ value: t, label: t })
                  ),
                ]}
              />
            </div>
          </div>
        </Card>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
            <SkeletonCard lines={4} />
            <SkeletonCard lines={4} />
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load exams"
            description={error}
            onRetry={loadExams}
          />
        ) : exams.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No exams on your schedule yet"
            description="Add an exam date to see your countdown, preparation progress, and recommended next steps here."
            actionLabel="Schedule First Exam"
            onAction={() => setExamModal({ open: true, exam: null })}
          />
        ) : filteredExams.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No exams found"
            description="Try another search, change the exam type, or view all exams."
            actionLabel="Show All Exams"
            onAction={() => {
              setTab('all');
              setSearchQuery('');
              setTypeFilter('All');
            }}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
            {filteredExams.map((exam) => (
              <ExamCard
                key={exam.id}
                exam={exam}
                onEnterExamMode={(item) => setExamModeTarget(item)}
                onEdit={(item) => setExamModal({ open: true, exam: item })}
                onDelete={(item) => setDeleteTarget(item)}
              />
            ))}
          </div>
        )}
      </div>

      <ExamFormModal
        isOpen={examModal.open}
        onClose={() => setExamModal({ open: false, exam: null })}
        userId={user?.id}
        subjects={subjects}
        exam={examModal.exam}
        onSaved={loadExams}
      />

      <ImportExamPaperModal
        isOpen={importPaperOpen}
        onClose={() => setImportPaperOpen(false)}
        userId={user?.id}
        subjects={subjects}
        onImported={loadExams}
      />

      <ExamModeModal
        isOpen={Boolean(examModeTarget)}
        onClose={() => setExamModeTarget(null)}
        exam={examModeTarget}
        subject={
          subjects.find((s) => s.id === examModeTarget?.subject_id) || null
        }
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Delete exam?"
        description={`Are you sure you want to remove "${deleteTarget?.exam_name}"?`}
        confirmLabel="Delete Exam"
      />
    </DashboardLayout>
  );
}
