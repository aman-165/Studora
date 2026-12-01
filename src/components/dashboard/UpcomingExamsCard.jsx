import { Calendar, GraduationCap, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ProgressBar,
} from '@/components/common';
import { formatCountdown } from '@/utils/dateUtils';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

export function UpcomingExamsCard({ exams = [], onAddExam }) {
  return (
    <Card>
      <CardHeader
        action={
          <Button
            variant="outline"
            size="sm"
            leftIcon={Plus}
            onClick={onAddExam}
          >
            Add Exam
          </Button>
        }
      >
        <CardTitle>Upcoming Exams</CardTitle>
        <CardDescription>
          Live countdowns paired with syllabus readiness.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {exams.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No upcoming exams scheduled"
            description="Add your midterm or final exam dates to activate countdowns and priority alerts."
            actionLabel="Schedule Exam"
            onAction={onAddExam}
          />
        ) : (
          <div className="space-y-3">
            {exams.map((exam) => {
              const countdownText = formatCountdown(exam.daysRemaining);
              const isUrgent = exam.daysRemaining <= 5;

              return (
                <div
                  key={exam.id}
                  className="space-y-2.5 rounded-xl border border-border p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: exam.subjectColor }}
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                        />
                        <p className="truncate text-sm font-semibold text-primary">
                          {exam.exam_name}
                        </p>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-text-secondary">
                        <span>{exam.subjectName}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-text-muted">
                          <Calendar className="h-3 w-3" />
                          {new Date(`${exam.exam_date}T00:00:00`).toLocaleDateString(
                            'en-US',
                            { month: 'short', day: 'numeric' }
                          )}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={isUrgent ? 'danger' : 'accent'}
                        size="sm"
                      >
                        {countdownText}
                      </Badge>
                      <Badge
                        variant={getPriorityBadgeVariant(exam.priorityLevel)}
                        size="sm"
                      >
                        {exam.priorityLevel}
                      </Badge>
                    </div>
                  </div>

                  <ProgressBar
                    label="Preparation progress"
                    value={exam.completionPercentage}
                    customColor={exam.subjectColor}
                    size="sm"
                    showPercentage
                  />
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
