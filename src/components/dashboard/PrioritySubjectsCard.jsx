import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

export function PrioritySubjectsCard({ subjects = [] }) {
  const [expandedId, setExpandedId] = useState(null);

  return (
    <Card padding="compact">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-warning" />
          <CardTitle>Priority Attention</CardTitle>
        </div>
        <CardDescription>
          Transparent rule-based ranking across exam date, syllabus gap,
          difficulty, confidence, and study time.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {subjects.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-text-muted">
            Add subjects and exam dates to see automatic priority insights.
          </p>
        ) : (
          <div className="space-y-3">
            {subjects.map((subject) => {
              const isExpanded = expandedId === subject.id;
              const breakdown = subject.priority?.breakdown;

              return (
                <div
                  key={subject.id}
                  className="space-y-2 rounded-xl border border-border bg-bg/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/subjects/${subject.id}`}
                      className="truncate text-xs font-semibold text-primary hover:text-accent"
                    >
                      {subject.name}
                    </Link>
                    <Badge
                      variant={getPriorityBadgeVariant(subject.priority.level)}
                      size="sm"
                    >
                      {subject.priority.level} · {subject.priority.score}
                    </Badge>
                  </div>

                  <p className="text-[11px] leading-relaxed text-text-secondary">
                    {subject.priority.warningMessage}
                  </p>

                  <p className="flex items-start gap-1.5 text-[11px] font-medium text-accent">
                    <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>{subject.priority.recommendation}</span>
                  </p>

                  {breakdown && (
                    <div className="pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : subject.id)
                        }
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-text-muted hover:text-primary"
                      >
                        {isExpanded ? (
                          <>
                            Hide rule breakdown
                            <ChevronUp className="h-3 w-3" />
                          </>
                        ) : (
                          <>
                            Rule breakdown
                            <ChevronDown className="h-3 w-3" />
                          </>
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface p-2 text-[10px] text-text-secondary">
                          <span>Exam date: +{breakdown.examProximityScore}</span>
                          <span>Syllabus gap: +{breakdown.syllabusGapScore}</span>
                          <span>Difficulty: +{breakdown.difficultyScore}</span>
                          <span>Confidence: +{breakdown.confidenceScore}</span>
                          <span>Topics left: +{breakdown.topicVolumeScore}</span>
                          <span>Time crunch: +{breakdown.timeCrunchScore}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
