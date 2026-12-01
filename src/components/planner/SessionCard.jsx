import { useState } from 'react';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  Play,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Badge, Button } from '@/components/common';
import { cn } from '@/utils/cn';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

function getSessionStatusBadge(status) {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'Missed':
      return 'danger';
    case 'Rescheduled':
      return 'warning';
    default:
      return 'accent';
  }
}

export function SessionCard({
  session,
  subject,
  topicTitle,
  onStartFocus,
  onComplete,
  onMarkMissed,
  onReschedule,
  onEdit,
  onDelete,
  busy = false,
}) {
  const [alsoCompleteTopic, setAlsoCompleteTopic] = useState(true);
  const isCompleted = session.completed || session.status === 'Completed';
  const isMissed = session.status === 'Missed';

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border bg-surface p-4 transition-colors',
        isMissed
          ? 'border-danger-border bg-danger-soft/20'
          : isCompleted
            ? 'border-border bg-bg/70'
            : 'border-border'
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span
            style={{ backgroundColor: subject?.color || '#2563EB' }}
            className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
          />

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4
                className={cn(
                  'text-sm font-semibold',
                  isCompleted ? 'text-text-muted line-through' : 'text-primary'
                )}
              >
                {subject?.name || 'General Study'} — {session.session_type}
              </h4>
              <Badge variant={getSessionStatusBadge(session.status)} size="sm">
                {session.status}
              </Badge>
              <Badge
                variant={getPriorityBadgeVariant(session.priority)}
                size="sm"
              >
                {session.priority}
              </Badge>
            </div>

            {topicTitle && (
              <p className="text-xs font-medium text-accent">
                Topic: {topicTitle}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary">
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Calendar className="h-3.5 w-3.5 text-text-muted" />
                {session.session_date}
              </span>
              {session.start_time && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-text-muted" />
                  {session.start_time.slice(0, 5)}
                </span>
              )}
              <span className="tabular-nums text-text-muted">
                {session.duration} min
              </span>
            </div>

            {session.notes && (
              <p className="pt-0.5 text-xs text-text-secondary">
                {session.notes}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5 self-end sm:self-start">
          {!isCompleted && onStartFocus && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={Play}
              disabled={busy}
              onClick={() => onStartFocus(session)}
            >
              Start Focus
            </Button>
          )}

          {!isCompleted && (
            <Button
              variant="accent"
              size="sm"
              leftIcon={CheckCircle2}
              isLoading={busy}
              onClick={() =>
                onComplete?.(session, Boolean(session.topic_id && alsoCompleteTopic))
              }
            >
              Complete
            </Button>
          )}

          {!isCompleted && !isMissed && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={XCircle}
              disabled={busy}
              onClick={() => onMarkMissed?.(session)}
            >
              Missed
            </Button>
          )}

          {!isCompleted && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={CalendarClock}
              disabled={busy}
              onClick={() => onReschedule?.(session)}
            >
              Reschedule
            </Button>
          )}

          <button
            type="button"
            onClick={() => onEdit?.(session)}
            aria-label="Edit study session"
            className="rounded-lg p-2 text-text-muted transition-colors hover:bg-bg-subtle hover:text-primary"
          >
            <Edit3 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onDelete?.(session)}
            aria-label="Delete study session"
            className="rounded-lg p-2 text-text-muted transition-colors hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!isCompleted && session.topic_id && (
        <label className="inline-flex cursor-pointer items-center gap-2 border-t border-border pt-2.5 text-xs text-text-secondary select-none">
          <input
            type="checkbox"
            checked={alsoCompleteTopic}
            onChange={(e) => setAlsoCompleteTopic(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-border-strong text-accent focus:ring-accent"
          />
          Also mark linked syllabus topic as Completed when finishing this session
        </label>
      )}
    </div>
  );
}
