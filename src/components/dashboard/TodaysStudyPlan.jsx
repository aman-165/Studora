import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  Clock,
  Play,
  Plus,
  CheckSquare,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from '@/components/common';
import { ROUTES } from '@/lib/constants';
import { cn } from '@/utils/cn';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

export function TodaysStudyPlan({
  tasks = [],
  onToggleComplete,
  onAddTask,
  completingId,
}) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={Plus}
            onClick={onAddTask}
          >
            Add Task
          </Button>
        }
      >
        <CardTitle>Today&apos;s Study Plan</CardTitle>
        <CardDescription>
          Prioritized tasks and study blocks scheduled for today.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {tasks.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title="Your study queue for today is clear"
            description="Add a topic, revision block, or assignment so you know exactly what to focus on next."
            actionLabel="Add Study Task"
            onAction={onAddTask}
          />
        ) : (
          <div className="space-y-2.5">
            {tasks.map((task) => {
              const isCompleted = task.status === 'Completed';
              return (
                <div
                  key={task.id}
                  className={cn(
                    'flex flex-col gap-3 rounded-xl border border-border p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between',
                    isCompleted ? 'bg-bg/60' : 'bg-surface hover:bg-bg/40'
                  )}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      style={{ backgroundColor: task.subjectColor }}
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                    />
                    <div className="min-w-0 space-y-1">
                      <p
                        className={cn(
                          'truncate text-sm font-semibold',
                          isCompleted
                            ? 'text-text-muted line-through'
                            : 'text-primary'
                        )}
                      >
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                        <span className="font-medium text-primary">
                          {task.subjectName}
                        </span>
                        <Badge variant="neutral" size="sm">
                          {task.itemType === 'session'
                            ? task.session_type || 'Session'
                            : task.task_type || 'Task'}
                        </Badge>
                        {task.start_time && (
                          <span className="tabular-nums text-text-muted">
                            {task.start_time.slice(0, 5)}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 tabular-nums text-text-muted">
                          <Clock className="h-3.5 w-3.5" />
                          {task.estimated_duration} min
                        </span>
                        <Badge
                          variant={getPriorityBadgeVariant(task.priority)}
                          size="sm"
                        >
                          {task.priority}
                        </Badge>
                        <Badge
                          variant={isCompleted ? 'success' : 'neutral'}
                          size="sm"
                        >
                          {task.status}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                    {!isCompleted && (
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={Play}
                        onClick={() =>
                          navigate(ROUTES.FOCUS, {
                            state: {
                              plannedSessionId:
                                task.itemType === 'session' ? task.id : undefined,
                              subjectId: task.subject_id || '',
                              topicId: task.topic_id || '',
                              topicTitle: task.title,
                              durationMinutes: task.estimated_duration,
                            },
                          })
                        }
                      >
                        Start
                      </Button>
                    )}
                    <Button
                      variant={isCompleted ? 'secondary' : 'accent'}
                      size="sm"
                      leftIcon={isCompleted ? CheckCircle2 : Circle}
                      isLoading={completingId === task.id}
                      onClick={() => onToggleComplete?.(task)}
                    >
                      {isCompleted ? 'Done' : 'Complete'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
