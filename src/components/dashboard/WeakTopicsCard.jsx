import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

export function WeakTopicsCard({ weakTopics = [] }) {
  if (!weakTopics.length) return null;

  return (
    <Card padding="compact">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-warning" />
          <CardTitle>Weak Topics &amp; Retention Risks</CardTitle>
        </div>
        <CardDescription>
          Topics flagged by low confidence, recall/quiz accuracy below 65%, or revision status.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {weakTopics.map((item) => (
          <div
            key={item.topicId}
            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-bg/50 p-2.5 text-xs"
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  style={{ backgroundColor: item.subjectColor }}
                  className="h-2 w-2 shrink-0 rounded-full"
                />
                <span className="truncate font-semibold text-primary">
                  {item.topicTitle}
                </span>
                <Badge
                  variant={getPriorityBadgeVariant(item.priorityLevel)}
                  size="sm"
                >
                  {item.priorityLevel}
                </Badge>
              </div>
              <p className="truncate text-[11px] text-text-secondary">
                {item.subjectName} · Unit {item.unitNumber} · {item.signalSummary}
              </p>
            </div>
            <Link
              to={`/subjects/${item.subjectId}`}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-accent hover:underline"
            >
              <span>Review</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
