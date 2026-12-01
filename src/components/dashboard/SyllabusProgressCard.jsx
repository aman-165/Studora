import { Link } from 'react-router-dom';
import { BookOpen, ChevronRight, Plus } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ProgressBar,
} from '@/components/common';
import { ROUTES } from '@/lib/constants';

export function SyllabusProgressCard({ subjects = [], onAddSubject }) {
  return (
    <Card>
      <CardHeader
        action={
          <Link
            to={ROUTES.SYLLABUS}
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
          >
            Full Tracker
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        <CardTitle>Overall Syllabus Progress</CardTitle>
        <CardDescription>
          Subject-wise topic completion across your semester.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {subjects.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subjects added yet"
            description="Add your semester subjects to begin tracking units and topics."
            actionLabel="Add First Subject"
            onAction={onAddSubject}
          />
        ) : (
          <div className="space-y-4">
            {subjects.map((subject) => (
              <div key={subject.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      style={{ backgroundColor: subject.color }}
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                    />
                    <span className="truncate font-semibold text-primary">
                      {subject.name}
                    </span>
                    {subject.subject_code && (
                      <span className="hidden text-text-muted sm:inline">
                        ({subject.subject_code})
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 tabular-nums text-text-secondary">
                    {subject.completedTopics}/{subject.totalTopics} topics
                  </span>
                </div>
                <ProgressBar
                  value={subject.completionPercentage}
                  customColor={subject.color}
                  size="sm"
                  showPercentage
                />
              </div>
            ))}

            <div className="pt-1">
              <Button
                variant="outline"
                size="sm"
                leftIcon={Plus}
                onClick={onAddSubject}
                fullWidth
              >
                Add Subject
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
