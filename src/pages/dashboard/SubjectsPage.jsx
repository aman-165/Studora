import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen, CheckCircle2, Clock3, HelpCircle, Layers, Plus, Search,
  Sparkles, Target, X, SlidersHorizontal,
} from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  Dropdown,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  SegmentedTabs,
  Select,
  SkeletonCard,
} from '@/components/common';
import {
  AiSyllabusModal,
  ImportSemesterModal,
  QuizRunnerModal,
  SubjectCard,
  SubjectFormModal,
} from '@/components/subjects';
import { PostImportStudyPlanModal } from '@/components/planner';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { DIFFICULTY_LEVELS, PRIORITY_LEVELS } from '@/lib/constants';
import {
  deleteSubject,
  duplicateSubjectStructure,
  fetchSubjectsWithDetails,
  setSubjectArchived,
} from '@/services/subjectService';

const SORT_OPTIONS = [
  { value: 'priority', label: 'Sort: Highest Priority' },
  { value: 'exam', label: 'Sort: Nearest Exam' },
  { value: 'completion_asc', label: 'Sort: Lowest Completion' },
  { value: 'completion_desc', label: 'Sort: Highest Completion' },
  { value: 'name', label: 'Sort: Name (A–Z)' },
];

export default function SubjectsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('All');
  const [archiveFilter, setArchiveFilter] = useState('active'); // 'active' | 'archived' | 'all'
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [sortBy, setSortBy] = useState('priority');

  const [subjectModal, setSubjectModal] = useState({
    open: false,
    subject: null,
  });
  const [aiSyllabusOpen, setAiSyllabusOpen] = useState(false);
  const [semesterImportOpen, setSemesterImportOpen] = useState(false);
  const [syllabusQuizOpen, setSyllabusQuizOpen] = useState(false);
  const [postPlanSubject, setPostPlanSubject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSubjects = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchSubjectsWithDetails(user.id);
      setSubjects(data);
    } catch (err) {
      setError(err?.message || 'Unable to load subjects.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  const semesterOptions = useMemo(() => {
    const names = Array.from(
      new Set(
        subjects
          .map((s) => (s.semester || '').trim())
          .filter(Boolean)
      )
    ).sort();
    return names;
  }, [subjects]);

  const filteredSubjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const matching = subjects.filter((subject) => {
      const archived = Boolean(subject.is_archived);
      const matchesArchive =
        archiveFilter === 'all'
          ? true
          : archiveFilter === 'archived'
            ? archived
            : !archived;

      const matchesSemester =
        semesterFilter === 'All' ||
        (subject.semester || '').trim() === semesterFilter;

      const matchesSearch =
        !query ||
        subject.name.toLowerCase().includes(query) ||
        subject.subject_code?.toLowerCase().includes(query) ||
        subject.semester?.toLowerCase().includes(query);

      const matchesDifficulty =
        difficultyFilter === 'All' || subject.difficulty === difficultyFilter;

      const matchesPriority =
        priorityFilter === 'All' || subject.priority?.level === priorityFilter;

      return (
        matchesArchive &&
        matchesSemester &&
        matchesSearch &&
        matchesDifficulty &&
        matchesPriority
      );
    });

    return [...matching].sort((a, b) => {
      switch (sortBy) {
        case 'exam': {
          const da = a.daysRemaining ?? 9999;
          const db = b.daysRemaining ?? 9999;
          return da - db;
        }
        case 'completion_asc':
          return a.completionPercentage - b.completionPercentage;
        case 'completion_desc':
          return b.completionPercentage - a.completionPercentage;
        case 'name':
          return a.name.localeCompare(b.name);
        case 'priority':
        default:
          return (b.priority?.score ?? 0) - (a.priority?.score ?? 0);
      }
    });
  }, [
    subjects,
    archiveFilter,
    semesterFilter,
    searchQuery,
    difficultyFilter,
    priorityFilter,
    sortBy,
  ]);

  const handleDuplicateSubject = async (subject) => {
    try {
      const cloned = await duplicateSubjectStructure(user?.id, subject);
      toast.success(
        'Subject duplicated',
        `Created "${cloned.name}" with ${subject.units?.length || 0} unit(s).`
      );
      await loadSubjects();
    } catch (err) {
      toast.error('Duplicate failed', err?.message || 'Could not clone subject.');
    }
  };

  const handleToggleArchive = async (subject) => {
    const nextArchived = !subject.is_archived;
    try {
      await setSubjectArchived(subject.id, nextArchived, user?.id);
      toast.success(
        nextArchived ? 'Subject archived' : 'Subject restored',
        nextArchived
          ? `${subject.name} moved to Archived (study history preserved).`
          : `${subject.name} restored to Active subjects.`
      );
      await loadSubjects();
    } catch (err) {
      toast.error('Archive update failed', err?.message || 'Please try again.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSubject(deleteTarget.id, user?.id);
      toast.success('Subject deleted', `${deleteTarget.name} has been removed.`);
      setDeleteTarget(null);
      await loadSubjects();
    } catch (err) {
      toast.error('Delete failed', err?.message || 'Could not delete subject.');
    } finally {
      setDeleting(false);
    }
  };

  const activeSubjects = subjects.filter((subject) => !subject.is_archived);
  const totalTopics = activeSubjects.reduce((sum, subject) => sum + (subject.totalTopics || 0), 0);
  const completedTopics = activeSubjects.reduce((sum, subject) => sum + (subject.completedTopics || 0), 0);
  const revisionTopics = activeSubjects.reduce((sum, subject) => sum + (subject.revisionTopics || 0), 0);
  const overallCompletion = totalTopics ? Math.round((completedTopics / totalTopics) * 100) : 0;
  const upcomingExams = activeSubjects.filter((subject) => subject.daysRemaining != null && subject.daysRemaining >= 0)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
  const hasFilters = searchQuery || semesterFilter !== 'All' || difficultyFilter !== 'All' || priorityFilter !== 'All' || sortBy !== 'priority';
  const resetFilters = () => {
    setSearchQuery('');
    setArchiveFilter('active');
    setSemesterFilter('All');
    setDifficultyFilter('All');
    setPriorityFilter('All');
    setSortBy('priority');
  };

  return (
    <DashboardLayout
      title="Subjects"
      subtitle="Manage your courses, exam targets, difficulty, and syllabus progress."
      rightActions={
        <Button
          variant="primary"
          size="sm"
          leftIcon={Plus}
          onClick={() => setSubjectModal({ open: true, subject: null })}
          className="hidden sm:inline-flex"
        >
          Add Subject
        </Button>
      }
    >
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          title="Your subjects"
          description="Keep your courses, syllabus progress, and exam priorities in one place."
          actions={
            <>
              <Dropdown
                align="right"
                items={[
                  {
                    label: 'Create Subject with AI',
                    icon: Sparkles,
                    onClick: () => setAiSyllabusOpen(true),
                  },
                  {
                    label: 'Import Entire Semester',
                    icon: Layers,
                    onClick: () => setSemesterImportOpen(true),
                  },
                  ...(subjects.some((s) => s.totalTopics > 0)
                    ? [
                        {
                          label: 'Run Full Syllabus Quiz',
                          icon: HelpCircle,
                          onClick: () => setSyllabusQuizOpen(true),
                        },
                      ]
                    : []),
                ]}
                trigger={
                  <Button variant="outline" size="sm" leftIcon={Sparkles}>
                    AI &amp; Import
                  </Button>
                }
              />
              <Button
                variant="primary"
                size="sm"
                leftIcon={Plus}
                onClick={() => setSubjectModal({ open: true, subject: null })}
              >
                Add Subject
              </Button>
            </>
          }
        />

        {/* At-a-glance overview */}
        {!loading && !error && subjects.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Active subjects', value: activeSubjects.length, icon: BookOpen, tone: 'text-accent bg-accent-soft' },
              { label: 'Syllabus complete', value: `${overallCompletion}%`, icon: CheckCircle2, tone: 'text-success bg-success-soft' },
              { label: 'Topics to revise', value: revisionTopics, icon: Target, tone: 'text-warning bg-warning-soft' },
              { label: 'Next exam', value: upcomingExams[0] ? `${upcomingExams[0].daysRemaining} days` : 'Not set', icon: Clock3, tone: 'text-info bg-info-soft' },
            ].map((item) => (
              <Card key={item.label} padding="compact" className="border-border/70">
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.tone}`}>
                    <item.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-text-muted sm:text-[11px]">{item.label}</p>
                    <p className="mt-0.5 font-display text-lg font-bold leading-tight text-primary sm:text-xl">{item.value}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* View Tabs + Search & Filter Toolbar */}
        <Card padding="compact" className="space-y-3.5 border-border/80">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SegmentedTabs
              ariaLabel="Subject archive view"
              activeTab={archiveFilter}
              onChange={setArchiveFilter}
              tabs={[
                { id: 'active', label: 'Active' },
                { id: 'archived', label: 'Archived' },
                { id: 'all', label: 'All' },
              ]}
            />
            <div className="w-full sm:w-72">
              <Input
                placeholder="Search by subject name or code..."
                leftIcon={Search}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <Select
              aria-label="Filter by semester"
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              options={[
                { value: 'All', label: 'Semester: All' },
                ...semesterOptions.map((sem) => ({ value: sem, label: sem })),
              ]}
            />

            <Select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              options={[
                { value: 'All', label: 'Difficulty: All' },
                ...DIFFICULTY_LEVELS.map((d) => ({ value: d, label: d })),
              ]}
            />

            <Select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              options={[
                { value: 'All', label: 'Priority: All' },
                ...PRIORITY_LEVELS.map((priority) => ({ value: priority, label: `Priority: ${priority}` })),
              ]}
            />

            <Select
              aria-label="Sort subjects"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              options={SORT_OPTIONS}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
            <p className="text-xs text-text-muted">
              Showing <span className="font-semibold text-primary">{filteredSubjects.length}</span> of {archiveFilter === 'active' ? activeSubjects.length : archiveFilter === 'archived' ? subjects.filter((s) => s.is_archived).length : subjects.length} subjects
            </p>
            {hasFilters && (
              <button type="button" onClick={resetFilters} className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            )}
          </div>
        </Card>

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
            <SkeletonCard lines={4} />
            <SkeletonCard lines={4} />
            <SkeletonCard lines={4} />
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load subjects"
            description={error}
            onRetry={loadSubjects}
          />
        ) : subjects.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subjects added yet"
            description="Create your semester subjects first so you can organize units, topics, tasks, and exam countdowns."
            actionLabel="Add Your First Subject"
            onAction={() => setSubjectModal({ open: true, subject: null })}
          />
        ) : filteredSubjects.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching subjects"
            description="Try a different search or remove a filter to find the subject you're looking for."
            actionLabel="Clear Filters"
            onAction={resetFilters}
          />
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-primary">Your course list</h2>
              <span className="text-xs text-text-muted">{filteredSubjects.length} {filteredSubjects.length === 1 ? 'course' : 'courses'}</span>
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredSubjects.map((subject, idx) => (
              <SubjectCard
                key={subject.id}
                subject={subject}
                index={idx}
                onEdit={(item) => setSubjectModal({ open: true, subject: item })}
                onDuplicate={handleDuplicateSubject}
                onToggleArchive={handleToggleArchive}
                onDelete={(item) => setDeleteTarget(item)}
              />
            ))}
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Subject Modal */}
      <SubjectFormModal
        isOpen={subjectModal.open}
        onClose={() => setSubjectModal({ open: false, subject: null })}
        userId={user?.id}
        subject={subjectModal.subject}
        onSaved={loadSubjects}
        onSwitchToAi={() => {
          setSubjectModal({ open: false, subject: null });
          setAiSyllabusOpen(true);
        }}
      />

      {/* AI Syllabus Upload & Subject Creation Wizard */}
      <AiSyllabusModal
        isOpen={aiSyllabusOpen}
        onClose={() => setAiSyllabusOpen(false)}
        userId={user?.id}
        existingSubjects={subjects}
        onCreated={async (result) => {
          await loadSubjects();
          if (result?.subject?.id && result?.topicsCreated > 0) {
            setPostPlanSubject(result.subject);
          }
        }}
      />

      {/* Post-AI Syllabus Study Plan Generator */}
      <PostImportStudyPlanModal
        isOpen={Boolean(postPlanSubject)}
        onClose={() => setPostPlanSubject(null)}
        userId={user?.id}
        subjectId={postPlanSubject?.id}
        subjectName={postPlanSubject?.name || ''}
        initialExamDate={postPlanSubject?.exam_date || ''}
        onScheduled={loadSubjects}
      />

      <ImportSemesterModal
        isOpen={semesterImportOpen}
        onClose={() => setSemesterImportOpen(false)}
        userId={user?.id}
        existingSubjects={subjects}
        onImported={loadSubjects}
      />

      <QuizRunnerModal
        isOpen={syllabusQuizOpen}
        onClose={() => setSyllabusQuizOpen(false)}
        subjects={subjects}
        initialScopeType="syllabus"
        onCompleted={loadSubjects}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Delete subject?"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Its units, topics, and scheduled exams will also be deleted.`}
        confirmLabel="Delete Subject"
      />
    </DashboardLayout>
  );
}
