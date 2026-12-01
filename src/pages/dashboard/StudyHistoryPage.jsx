import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Flame,
  History,
  Play,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  SegmentedTabs,
  Select,
  SkeletonList,
} from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ROUTES } from '@/lib/constants';
import {
  deleteStudyHistorySession,
  fetchFocusWorkspace,
} from '@/services/focusService';

export default function StudyHistoryPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [sessions, setSessions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [streaks, setStreaks] = useState({ currentStreak: 0, longestStreak: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchFocusWorkspace(user.id);
      setSessions(data.allCompletedSessions);
      setSubjects(data.subjects);
      setStreaks(data.streaks);
    } catch (err) {
      setError(err?.message || 'Unable to load study history.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const { subjectById, topicById } = useMemo(() => {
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
    return { subjectById: sMap, topicById: tMap };
  }, [subjects]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      const subjName = (subjectById[s.subject_id]?.name || 'General Study').toLowerCase();
      const topicName = (topicById[s.topic_id] || '').toLowerCase();

      const matchesSearch =
        !q ||
        subjName.includes(q) ||
        topicName.includes(q) ||
        (s.notes || '').toLowerCase().includes(q);

      const matchesSubject =
        subjectFilter === 'All'
          ? true
          : subjectFilter === 'General'
            ? !s.subject_id
            : s.subject_id === subjectFilter;

      const matchesType =
        typeFilter === 'All' || s.session_type === typeFilter;

      return matchesSearch && matchesSubject && matchesType;
    });
  }, [sessions, subjectById, topicById, searchQuery, subjectFilter, typeFilter]);

  const summary = useMemo(() => {
    const totalMinutes = sessions.reduce(
      (sum, s) => sum + Number(s.duration || 0),
      0
    );
    const pomodoroCount = sessions.filter(
      (s) => s.session_type === 'Pomodoro'
    ).length;

    return {
      totalHours: Number((totalMinutes / 60).toFixed(1)),
      totalSessions: sessions.length,
      pomodoroCount,
    };
  }, [sessions]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteStudyHistorySession(deleteTarget.id, user?.id);
      toast.success('Log deleted', 'Study history updated.');
      setDeleteTarget(null);
      await loadHistory();
    } catch (err) {
      toast.error('Delete failed', err?.message || 'Could not remove log.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout
      title="Your study history"
      subtitle="Review all completed focus sessions, study logs, and streak consistency."
      rightActions={
        <Link to={ROUTES.FOCUS}>
          <Button variant="accent" size="sm" leftIcon={Play}>
            Start Focus
          </Button>
        </Link>
      }
    >
      <div className="space-y-5 sm:space-y-6">
        {/* Metrics */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Card padding="compact">
            <p className="text-xs font-medium text-text-muted">Total Logged</p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-primary">
              {summary.totalHours}h
            </p>
          </Card>
          <Card padding="compact">
            <p className="text-xs font-medium text-text-muted">
              Sessions completed
            </p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-accent">
              {summary.totalSessions}
            </p>
          </Card>
          <Card padding="compact">
            <p className="text-xs font-medium text-text-muted">
              Pomodoro Sprints
            </p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-success">
              {summary.pomodoroCount}
            </p>
          </Card>
          <Card padding="compact">
            <p className="flex items-center gap-1 text-xs font-medium text-text-muted">
              <Flame className="h-3.5 w-3.5 text-warning" />
              Current / Best
            </p>
            <p className="mt-1 tabular-nums font-display text-xl font-bold text-primary">
              {streaks.currentStreak}d / {streaks.longestStreak}d
            </p>
          </Card>
        </div>

        {/* Filters */}
        <Card padding="compact" className="space-y-3">
          <SegmentedTabs
            ariaLabel="Filter by session type"
            activeTab={typeFilter}
            onChange={setTypeFilter}
            tabs={[
              { id: 'All', label: 'All' },
              { id: 'Pomodoro', label: 'Pomodoro' },
              { id: 'Study', label: 'Study' },
              { id: 'Revision', label: 'Revision' },
              { id: 'Practice', label: 'Practice' },
            ]}
          />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Input
              placeholder="Search subject, topic, or notes..."
              leftIcon={Search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              options={[
                { value: 'All', label: 'Subject: All' },
                { value: 'General', label: 'General Study' },
                ...subjects.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          </div>
        </Card>

        {/* Session Log List */}
        {loading ? (
          <SkeletonList count={5} />
        ) : error ? (
          <ErrorState
            title="Could not load study history"
            description={error}
            onRetry={loadHistory}
          />
        ) : sessions.length === 0 ? (
          <EmptyState
            icon={History}
            title="No completed study sessions yet"
            description="Complete a Pomodoro sprint or mark a planned study block complete to build your history."
            actionLabel="Open Focus Timer"
            onAction={() => navigate(ROUTES.FOCUS)}
          />
        ) : filteredSessions.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching history logs"
            description="Try adjusting your search or clearing subject/type filters."
            actionLabel="Reset Filters"
            onAction={() => {
              setSearchQuery('');
              setSubjectFilter('All');
              setTypeFilter('All');
            }}
          />
        ) : (
          <div className="space-y-2.5">
            {filteredSessions.map((session) => {
              const subj = subjectById[session.subject_id];
              const topicTitle = topicById[session.topic_id];

              return (
                <Card
                  key={session.id}
                  padding="compact"
                  className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3 rounded-xl border border-border/70 bg-bg-subtle/30 p-3 sm:p-4">
                    <span
                      style={{ backgroundColor: subj?.color || '#2563EB' }}
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-primary">
                          {subj?.name || 'General Study'}
                        </p>
                        <Badge variant="accent" size="sm">
                          {session.session_type}
                        </Badge>
                        {topicTitle && (
                          <span className="truncate text-xs text-text-secondary">
                            · {topicTitle}
                          </span>
                        )}
                      </div>

                      {session.notes && (
                        <p className="text-xs text-text-secondary">
                          {session.notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="h-3.5 w-3.5" />
                          {session.session_date}
                          {session.start_time
                            ? ` at ${session.start_time.slice(0, 5)}`
                            : ''}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums font-medium text-primary">
                          <Clock className="h-3.5 w-3.5 text-text-muted" />
                          {session.duration} min
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(session)}
                    aria-label="Delete session log"
                    className="self-end rounded-lg p-2 text-text-muted transition-colors hover:bg-danger-soft hover:text-danger sm:self-center"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Remove study log?"
        description="Deleting this log removes its duration from your study analytics and streak history."
        confirmLabel="Delete Log"
      />
    </DashboardLayout>
  );
}
