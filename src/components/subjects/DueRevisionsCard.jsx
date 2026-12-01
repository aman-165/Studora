import { useState } from 'react';
import { CalendarClock, CheckCircle2, RotateCcw } from 'lucide-react';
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

export function DueRevisionsCard({
  revisions = [],
  onCompleteRevision,
  busyId,
  emptyCompact = false,
}) {
  const [confidenceById, setConfidenceById] = useState({});

  if (revisions.length === 0 && emptyCompact) {
    return null;
  }

  return (
    <Card>
      <CardHeader
        action={
          revisions.length > 0 && (
            <Badge variant="warning" size="sm">
              {revisions.length} Due
            </Badge>
          )
        }
      >
        <div className="flex items-center gap-2">
          <RotateCcw className="h-4.5 w-4.5 text-warning" />
          <CardTitle>Spaced Revision Queue</CardTitle>
        </div>
        <CardDescription>
          Topics due for spaced recall (+1d / +3d / +7d / +14d) or flagged Needs
          Revision.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {revisions.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No revisions due today"
            description="Complete syllabus topics or flag weak chapters for revision to build your spaced recall schedule."
          />
        ) : (
          <div className="space-y-2.5">
            {revisions.map((item) => {
              const conf =
                confidenceById[item.id] ?? item.confidence_rating ?? 3;
              const stage = Number(item.revision_stage || 0);

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-bg/50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      style={{ backgroundColor: item.subjectColor || '#2563EB' }}
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                    />
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-semibold text-primary">
                        {item.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                        <span className="font-medium text-primary">
                          {item.subjectName}
                        </span>
                        <span>· Unit {item.unitNumber}</span>
                        <Badge variant="accent" size="sm">
                          Stage {stage}/4
                        </Badge>
                        {item.next_revision_date && (
                          <span className="tabular-nums text-text-muted">
                            Due {item.next_revision_date}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-center">
                    <label className="flex items-center gap-1.5 text-xs text-text-secondary">
                      <span>Conf:</span>
                      <select
                        aria-label={`Confidence rating for ${item.title}`}
                        value={conf}
                        onChange={(e) =>
                          setConfidenceById((prev) => ({
                            ...prev,
                            [item.id]: Number(e.target.value),
                          }))
                        }
                        className="rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-primary"
                      >
                        <option value={1}>1/5</option>
                        <option value={2}>2/5</option>
                        <option value={3}>3/5</option>
                        <option value={4}>4/5</option>
                        <option value={5}>5/5</option>
                      </select>
                    </label>

                    <Button
                      variant="accent"
                      size="sm"
                      leftIcon={CheckCircle2}
                      isLoading={busyId === item.id}
                      onClick={() => onCompleteRevision?.(item, conf)}
                    >
                      Mark Revised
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
