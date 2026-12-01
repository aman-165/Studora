import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  Flame,
  Play,
  Sparkles,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, ProgressBar } from '@/components/common';
import { ROUTES } from '@/lib/constants';
import { formatCountdown } from '@/utils/dateUtils';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

export function ExamCard({ exam, onEdit, onDelete, onEnterExamMode }) {
  const [showBreakdown, setShowBreakdown] = useState(false);
  const isPast = exam.daysRemaining !== null && exam.daysRemaining < 0;
  const countdownText = formatCountdown(exam.daysRemaining);
  const readiness = exam.readiness;

  return (
    <Card padding="none" className="flex h-full flex-col overflow-hidden border-border/80">
      <div
        style={{ backgroundColor: exam.subjectColor }}
        className="h-1 w-full"
      />

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {/* Top Row: Subject + Countdown */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-accent">
                {exam.subjectName}
              </span>
              {exam.subjectCode && (
                <span className="font-mono text-[11px] text-text-muted">
                  ({exam.subjectCode})
                </span>
              )}
            </div>
            <h3 className="mt-1 line-clamp-2 font-display text-lg font-bold leading-snug text-primary">
              {exam.exam_name}
            </h3>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge
              variant={
                isPast
                  ? 'neutral'
                  : exam.daysRemaining <= 3
                    ? 'danger'
                    : exam.daysRemaining <= 7
                      ? 'warning'
                      : 'accent'
              }
              size="md"
            >
              {countdownText}
            </Badge>
            <Badge variant="neutral" size="sm">
              {exam.exam_type}
            </Badge>
          </div>
        </div>

        {/* Date & Time */}
        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-text-secondary">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Calendar className="h-3.5 w-3.5 text-text-muted" />
            {exam.exam_date}
          </span>
          {exam.exam_time && (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-text-muted" />
              {exam.exam_time.slice(0, 5)}
            </span>
          )}
          <Badge
            variant={getPriorityBadgeVariant(exam.priority?.level)}
            size="sm"
            dot
          >
            {exam.priority?.level} Priority
          </Badge>
        </div>

        {/* Exam Readiness Score */}
        {readiness && (
          <div className="mt-4 space-y-2.5 rounded-xl border border-border/80 bg-bg-subtle/50 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-primary">
                Your readiness · {readiness.readinessScore}%
              </span>
              <Badge variant={readiness.statusTone} size="sm">
                {readiness.statusLabel}
              </Badge>
            </div>

            <ProgressBar
              value={readiness.readinessScore}
              variant={readiness.statusTone}
              size="sm"
            />

            {readiness.weaknesses?.length > 0 && (
              <ul className="space-y-1 text-[11px] text-text-secondary">
                {readiness.weaknesses.map((w) => (
                  <li key={w} className="flex items-start gap-1.5">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-warning" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            )}

            {exam.riskPrediction && !isPast && (
              <div className="rounded-lg border border-border bg-surface px-2.5 py-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-primary">
                    Preparation pace
                  </span>
                  <Badge variant={exam.riskPrediction.tone} size="sm">
                    {exam.riskPrediction.category}
                  </Badge>
                </div>
                <p className="mt-1 text-text-secondary">
                  {exam.riskPrediction.explanation}
                </p>
              </div>
            )}

            <p className="flex items-start gap-1.5 text-[11px] font-medium text-accent">
              <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
              <span>{readiness.recommendedAction}</span>
            </p>

            <button
              type="button"
              onClick={() => setShowBreakdown((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-text-muted hover:text-primary"
            >
              {showBreakdown ? (
                <>
                  Hide score details
                  <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  How this score is calculated ({exam.completionPercentage}% syllabus ·{' '}
                  {exam.pendingTopics} pending)
                  <ChevronDown className="h-3 w-3" />
                </>
              )}
            </button>

            {showBreakdown && (
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface p-2 text-[10px] text-text-secondary">
                <span>Syllabus coverage: {readiness.breakdown.syllabusPts}/45</span>
                <span>Revision: {readiness.breakdown.revisionPts}/20</span>
                <span>Confidence: {readiness.breakdown.confidencePts}/15</span>
                <span>Practice &amp; study: {readiness.breakdown.momentumPts}/20</span>
              </div>
            )}
          </div>
        )}

        {/* Exam Warnings */}
        {exam.warnings?.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {exam.warnings.map((warn) => (
              <div
                key={warn.type}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  warn.tone === 'danger'
                    ? 'border-danger-border bg-danger-soft text-danger'
                    : 'border-warning-border bg-warning-soft text-warning'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{warn.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Notes */}
        {exam.notes && (
          <p className="mt-3 flex items-start gap-1.5 text-xs text-text-secondary">
            <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-muted" />
            <span>{exam.notes}</span>
          </p>
        )}

        {/* Footer Actions */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {!isPast && onEnterExamMode && (
              <Button
                variant="accent"
                size="sm"
                leftIcon={Flame}
                onClick={() => onEnterExamMode(exam)}
              >
                Exam Mode
              </Button>
            )}
            <Link to={`/subjects/${exam.subject_id}`}>
              <Button variant="outline" size="sm" leftIcon={BookOpen}>
                Syllabus
              </Button>
            </Link>
            <Link
              to={ROUTES.FOCUS}
              state={{ subjectId: exam.subject_id, topicTitle: exam.exam_name }}
            >
              <Button variant="ghost" size="sm" leftIcon={Play}>
                Focus
              </Button>
            </Link>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit?.(exam)}
              aria-label={`Edit ${exam.exam_name}`}
              className="rounded-lg p-2 text-text-muted transition-colors hover:bg-bg-subtle hover:text-primary"
            >
              <Edit3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete?.(exam)}
              aria-label={`Delete ${exam.exam_name}`}
              className="rounded-lg p-2 text-text-muted transition-colors hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}
