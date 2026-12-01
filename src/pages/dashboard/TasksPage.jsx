import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckSquare, FileUp, Plus, Search } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  SegmentedTabs,
  Select,
  SkeletonList,
} from '@/components/common';
import {
  ImportAssignmentModal,
  TaskFormModal,
  TaskItemCard,
} from '@/components/tasks';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { PRIORITY_LEVELS, TASK_STATUSES } from '@/lib/constants';
import {
  deleteTask,
  fetchTasksWorkspace,
  toggleTaskComplete,
} from '@/services/taskService';
import { toLocalDateString } from '@/utils/dateUtils';

const PRIORITY_RANK = { Critical: 4, High: 3, Medium: 2, Low: 1 };

export default function TasksPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [tasks, setTasks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [viewTab, setViewTab] = useState('all'); // 'all' | 'today' | 'upcoming' | 'completed'
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [sortBy, setSortBy] = useState('due_date');

  const [taskModal, setTaskModal] = useState({ open: false, task: null });
  const [importAssignOpen, setImportAssignOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadTasks = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchTasksWorkspace(user.id);
      setTasks(data.tasks);
      setSubjects(data.subjects);
    } catch (err) {
      setError(err?.message || 'Unable to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const subjectById = useMemo(() => {
    const map = {};
    for (const s of subjects) map[s.id] = s;
    return map;
  }, [subjects]);

  const todayStr = toLocalDateString(new Date());

  const summary = useMemo(() => {
    let todo = 0;
    let inProgress = 0;
    let completed = 0;
    let overdue = 0;

    for (const t of tasks) {
      if (t.status === 'Completed') {
        completed += 1;
      } else {
        if (t.status === 'In Progress') inProgress += 1;
        else todo += 1;
        if (t.due_date && t.due_date < todayStr) overdue += 1;
      }
    }
    return { todo, inProgress, completed, overdue };
  }, [tasks, todayStr]);

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const list = tasks.filter((t) => {
      const matchesSearch =
        !query ||
        t.title.toLowerCase().includes(query) ||
        t.description?.toLowerCase().includes(query);

      const isOverdue =
        t.status !== 'Completed' && t.due_date && t.due_date < todayStr;

      const matchesTab =
        viewTab === 'all'
          ? true
          : viewTab === 'today'
            ? t.status !== 'Completed' && t.due_date === todayStr
            : viewTab === 'upcoming'
              ? t.status !== 'Completed' && (!t.due_date || t.due_date >= todayStr)
              : t.status === 'Completed';

      const matchesStatus =
        statusFilter === 'All'
          ? true
          : statusFilter === 'Overdue'
            ? isOverdue
            : t.status === statusFilter;

      const matchesPriority =
        priorityFilter === 'All' || t.priority === priorityFilter;

      const matchesSubject =
        subjectFilter === 'All'
          ? true
          : subjectFilter === 'General'
            ? !t.subject_id
            : t.subject_id === subjectFilter;

      return (
        matchesSearch && matchesTab && matchesStatus && matchesPriority && matchesSubject
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'priority') {
        return (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
      }
      if (sortBy === 'duration') {
        return (b.estimated_duration || 0) - (a.estimated_duration || 0);
      }
      if (sortBy === 'status') {
        return a.status.localeCompare(b.status);
      }
      // due_date
      const da = a.due_date || '9999-12-31';
      const db = b.due_date || '9999-12-31';
      return da.localeCompare(db);
    });
  }, [
    tasks,
    searchQuery,
    viewTab,
    statusFilter,
    priorityFilter,
    subjectFilter,
    sortBy,
    todayStr,
  ]);

  const handleToggleComplete = async (task) => {
    setBusyId(task.id);
    try {
      const updated = await toggleTaskComplete(task, user?.id);
      toast.success(
        updated.status === 'Completed' ? 'Task completed' : 'Task reopened',
        updated.title
      );
      await loadTasks();
    } catch (err) {
      toast.error('Update failed', err?.message || 'Could not update task.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTask(deleteTarget.id, user?.id);
      toast.success('Task deleted', deleteTarget.title);
      setDeleteTarget(null);
      await loadTasks();
    } catch (err) {
      toast.error('Delete failed', err?.message || 'Could not delete task.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title="Tasks"
      subtitle="A simple place to keep assignments, revision, and study work moving."
      rightActions={
        <Button
          variant="primary"
          size="sm"
          leftIcon={Plus}
          onClick={() => setTaskModal({ open: true, task: null })}
          className="hidden sm:inline-flex"
        >
          Add Task
        </Button>
      }
    >
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          title="Your study tasks"
          description="Start with what is due soon. Keep the rest organized without feeling overwhelmed."
          actions={
            <>
              <Button
                variant="outline"
                size="sm"
                leftIcon={FileUp}
                onClick={() => setImportAssignOpen(true)}
              >
                Import Assignment
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={Plus}
                onClick={() => setTaskModal({ open: true, task: null })}
              >
                Add Task
              </Button>
            </>
          }
        />

        <SegmentedTabs
          ariaLabel="Task view presets"
          activeTab={viewTab}
          onChange={setViewTab}
          tabs={[
            { id: 'all', label: 'All', count: tasks.length },
            {
              id: 'today',
              label: 'Today',
              count: tasks.filter((t) => t.status !== 'Completed' && t.due_date === todayStr).length,
            },
            {
              id: 'upcoming',
              label: 'Upcoming',
              count: tasks.filter(
                (t) => t.status !== 'Completed' && (!t.due_date || t.due_date >= todayStr)
              ).length,
            },
            { id: 'completed', label: 'Completed', count: summary.completed },
          ]}
        />

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card padding="compact" className="relative overflow-hidden">
            <p className="text-xs font-medium text-text-muted">Not started</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-primary">
              {summary.todo}
            </p>
          </Card>
          <Card padding="compact" className="relative overflow-hidden">
            <p className="text-xs font-medium text-text-muted">In progress</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-accent">
              {summary.inProgress}
            </p>
          </Card>
          <Card padding="compact" className="relative overflow-hidden">
            <p className="text-xs font-medium text-text-muted">Needs attention</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-danger">
              {summary.overdue}
            </p>
          </Card>
          <Card padding="compact" className="relative overflow-hidden">
            <p className="text-xs font-medium text-text-muted">Completed</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-success">
              {summary.completed}
            </p>
          </Card>
        </div>

        {/* Filters */}
        <Card padding="compact">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <Input
                placeholder="Find a task or assignment..."
                leftIcon={Search}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="lg:col-span-2">
              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'All', label: 'Status: All' },
                  { value: 'Overdue', label: 'Overdue' },
                  ...TASK_STATUSES.map((s) => ({ value: s, label: s })),
                ]}
              />
            </div>
            <div className="lg:col-span-2">
              <Select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                options={[
                  { value: 'All', label: 'Priority: All' },
                  ...PRIORITY_LEVELS.map((p) => ({ value: p, label: p })),
                ]}
              />
            </div>
            <div className="lg:col-span-2">
              <Select
                aria-label="Filter by subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                options={[
                  { value: 'All', label: 'Subject: All' },
                  { value: 'General', label: 'General' },
                  ...subjects.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            </div>
            <div className="lg:col-span-2">
              <Select
                aria-label="Sort tasks"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                options={[
                  { value: 'due_date', label: 'Sort: Due Date' },
                  { value: 'priority', label: 'Sort: Priority' },
                  { value: 'status', label: 'Sort: Status' },
                  { value: 'duration', label: 'Sort: Duration' },
                ]}
              />
            </div>
          </div>
        </Card>

        {/* Task List */}
        {!loading && !error && tasks.length > 0 && filteredTasks.length > 0 && (
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-primary">{viewTab === 'today' ? 'Due today' : viewTab === 'upcoming' ? 'Upcoming work' : viewTab === 'completed' ? 'Finished tasks' : 'Your task list'}</h2>
              <p className="mt-1 text-xs text-text-muted">{filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'} shown</p>
            </div>
          </div>
        )}
        {loading ? (
          <SkeletonList count={4} />
        ) : error ? (
          <ErrorState
            title="Could not load tasks"
            description={error}
            onRetry={loadTasks}
          />
        ) : tasks.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title="No tasks created yet"
            description="Add assignments, revision sets, mock tests, or topic tasks to stay organized."
            actionLabel="Create First Task"
            onAction={() => setTaskModal({ open: true, task: null })}
          />
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching tasks"
            description="Try clearing your search or adjusting filters."
            actionLabel="Reset Filters"
            onAction={() => {
              setSearchQuery('');
              setStatusFilter('All');
              setPriorityFilter('All');
              setSubjectFilter('All');
            }}
          />
        ) : (
          <div className="space-y-3">
            {filteredTasks.map((task) => (
              <TaskItemCard
                key={task.id}
                task={task}
                subject={subjectById[task.subject_id]}
                busy={busyId === task.id}
                onToggleComplete={handleToggleComplete}
                onEdit={(item) => setTaskModal({ open: true, task: item })}
                onDelete={(item) => setDeleteTarget(item)}
              />
            ))}
          </div>
        )}
      </div>

      <TaskFormModal
        isOpen={taskModal.open}
        onClose={() => setTaskModal({ open: false, task: null })}
        userId={user?.id}
        subjects={subjects}
        task={taskModal.task}
        onSaved={loadTasks}
      />

      <ImportAssignmentModal
        isOpen={importAssignOpen}
        onClose={() => setImportAssignOpen(false)}
        userId={user?.id}
        subjects={subjects}
        onImported={loadTasks}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Delete task?"
        description={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Task"
      />
    </DashboardLayout>
  );
}
