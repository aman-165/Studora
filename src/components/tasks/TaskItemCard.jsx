import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/common';
import { cn } from '@/utils/cn';
import { toLocalDateString } from '@/utils/dateUtils';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

function formatDueDate(dateString, todayStr) {
  if (!dateString) return 'No due date';
  if (dateString === todayStr) return 'Due today';
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = toLocalDateString(tomorrow);
  if (dateString === tomorrowStr) return 'Due tomorrow';
  const date = new Date(`${dateString}T00:00:00`);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
}

function getStatusBadgeVariant(status) {
  if (status === 'Completed') return 'success';
  if (status === 'In Progress') return 'accent';
  return 'neutral';
}

export function TaskItemCard({
  task,
  subject,
  onToggleComplete,
  onEdit,
  onDelete,
  busy = false,
}) {
  const todayStr = toLocalDateString(new Date());
  const isCompleted = task.status === 'Completed';
  const isOverdue = Boolean(
    !isCompleted && task.due_date && task.due_date < todayStr
  );

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border bg-surface p-3.5 transition-all duration-200 sm:flex-row sm:items-start sm:justify-between sm:p-4',
        isOverdue
          ? 'border-danger-border bg-danger-soft/25'
          : isCompleted
            ? 'border-border bg-bg/70'
            : 'border-border hover:-translate-y-0.5 hover:border-border-strong hover:shadow-sm'
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => onToggleComplete?.(task)}
          aria-label={
            isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`
          }
          className="mt-0.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-success-soft hover:text-success disabled:opacity-50"
        >
          {isCompleted ? (
            <CheckCircle2 className="h-5 w-5 text-success" />
          ) : (
            <Circle className="h-5 w-5" />
          )}
        </button>

        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p
              className={cn(
                'text-sm font-semibold leading-snug sm:text-[15px]',
                isCompleted ? 'text-text-muted line-through' : 'text-primary'
              )}
            >
              {task.title}
            </p>
            {isOverdue && (
              <Badge variant="danger" size="sm">
                <AlertCircle className="h-3 w-3" />
                Overdue
              </Badge>
            )}
          </div>

          {task.description && (
            <p className="text-xs leading-relaxed text-text-secondary">
              {task.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-primary">
              <span
                style={{ backgroundColor: subject?.color || '#64748B' }}
                className="h-2 w-2 rounded-full"
              />
              {subject?.name || 'General'}
            </span>

            <Badge variant="neutral" size="sm">
              {task.task_type}
            </Badge>

            <Badge variant={getPriorityBadgeVariant(task.priority)} size="sm">
              {task.priority}
            </Badge>

            <Badge variant={getStatusBadgeVariant(task.status)} size="sm">
              {task.status}
            </Badge>

            <span className="inline-flex items-center gap-1 tabular-nums text-text-muted">
              <Clock className="h-3.5 w-3.5" />
              {task.estimated_duration} min
            </span>

            {task.due_date && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 tabular-nums',
                  isOverdue ? 'font-medium text-danger' : 'text-text-muted'
                )}
              >
                <Calendar className="h-3.5 w-3.5" />
                {formatDueDate(task.due_date, todayStr)}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
        <button
          type="button"
          onClick={() => onEdit?.(task)}
          aria-label={`Edit ${task.title}`}
          className="rounded-lg p-2 text-text-muted transition-colors hover:bg-bg-subtle hover:text-primary"
        >
          <Edit3 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete?.(task)}
          aria-label={`Delete ${task.title}`}
          className="rounded-lg p-2 text-text-muted transition-colors hover:bg-danger-soft hover:text-danger"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
