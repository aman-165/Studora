import { Link } from 'react-router-dom';
import {
  AlarmClockOff,
  ArrowRight,
  CheckCircle2,
  Clock,
  Play,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, Card } from '@/components/common';
import { formatCountdown } from '@/utils/dateUtils';
import { getPriorityBadgeVariant } from '@/utils/priorityEngine';

export function RecommendedNextActionCard({
  recommendation,
  totalCandidates = 0,
  currentPosition = 0,
  energyLevel = 'Medium',
  onChangeEnergy,
  onStartStudying,
  onChangeRecommendation,
  onMarkCompleted,
  onSnooze,
  onFeedback,
  busy = false,
  hasSubjects = false,
  onAddSubject,
}) {
  if (!recommendation) {
    return (
      <Card className="border-accent-border/70 'bg-gradient-to-br' from-accent-soft/50 to-surface">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-text-inverse">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                Your next best step
              </p>
              <h3 className="mt-0.5 font-display text-base font-bold text-primary">
                {hasSubjects
                  ? 'All active topics and revisions are caught up!'
                  : 'Add your first subject to unlock smart recommendations'}
              </h3>
              <p className="mt-0.5 text-xs text-text-secondary sm:text-sm">
                {hasSubjects
                  ? 'Run a timed practice block or review upcoming exams in your planner.'
                  : 'Track your units, exam dates, and confidence so STUDORA helps you decide what matters most.'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 gap-2">
            {!hasSubjects && onAddSubject ? (
              <Button variant="accent" size="sm" onClick={onAddSubject}>
                Add Subject
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={onStartStudying}>
                Open Focus Timer
              </Button>
            )}
          </div>
        </div>
      </Card>
    );
  }

  const isSetup = recommendation.kind === 'subject_setup';

  return (
    <Card className="border-accent-border/70 'bg-gradient-to-br' from-accent-soft/25 via-surface to-surface shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1 space-y-2.5">
          {/* Header Row */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-[10px] font-bold uppercase 'tracking-[0.1em]' text-accent">
              <Sparkles className="h-3.5 w-3.5" />
              Your next best step
            </span>

            <Badge
              variant={getPriorityBadgeVariant(recommendation.priorityLevel)}
              size="sm"
            >
              {recommendation.priorityLevel} Priority
            </Badge>

            {recommendation.kind === 'revision' && (
              <Badge variant="warning" size="sm">
                Revision Due
              </Badge>
            )}

            {totalCandidates > 1 && (
              <span className="text-[11px] font-medium text-text-muted">
                Option {currentPosition + 1} of {totalCandidates}
              </span>
            )}
          </div>

          {/* Subject & Topic Heading */}
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
              <span
                style={{ backgroundColor: recommendation.subjectColor }}
                className="h-2.5 w-2.5 shrink-0 rounded-full"
              />
              <span className="font-semibold text-primary">
                {recommendation.subjectName}
              </span>
              {recommendation.unitNumber && (
                <span>
                  · Unit {recommendation.unitNumber}
                  {recommendation.unitTitle ? `: ${recommendation.unitTitle}` : ''}
                </span>
              )}
              {recommendation.daysRemaining !== null &&
                recommendation.daysRemaining >= 0 && (
                  <span className="font-medium text-text-muted">
                    · Exam: {formatCountdown(recommendation.daysRemaining)}
                  </span>
                )}
            </div>

            <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-primary sm:text-2xl">
              {recommendation.topicTitle}
            </h3>
          </div>

          {/* Duration, Score & Energy Check-In */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-surface px-2.5 py-1.5 font-semibold text-primary shadow-xs">
              <Clock className="h-3.5 w-3.5 text-accent" />
              {recommendation.recommendedMinutes} minutes
            </span>
            <span className="text-text-muted">
              Score {recommendation.score}/100
            </span>

            {onChangeEnergy && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg p-0.5">
                <span className="px-1.5 text-[11px] text-text-muted">
                  Energy:
                </span>
                {['Low', 'Medium', 'High'].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onChangeEnergy(lvl)}
                    className={`cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      energyLevel === lvl
                        ? 'bg-accent text-text-inverse'
                        : 'text-text-secondary hover:text-primary'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            )}
          </div>

          {recommendation.reasons?.length > 0 && (
            <ul className="grid grid-cols-1 gap-1 pt-0.5 text-xs text-text-secondary sm:grid-cols-2">
              {recommendation.reasons.map((reason) => (
                <li key={reason} className="flex items-start gap-1.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          )}

          {!isSetup && onFeedback && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-medium text-text-muted">
                Feedback:
              </span>
              {[
                { key: 'helpful', label: 'Helpful' },
                { key: 'too_difficult', label: 'Too difficult' },
                { key: 'too_much_time', label: 'Too much time' },
                { key: 'not_helpful', label: 'Not helpful' },
              ].map((fb) => (
                <button
                  key={fb.key}
                  type="button"
                  onClick={() => onFeedback(recommendation, fb.key)}
                  className="cursor-pointer rounded-md border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-text-secondary transition-colors hover:border-accent hover:text-accent"
                >
                  {fb.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:w-56 lg:flex-col lg:items-stretch">
          {isSetup ? (
            <Link to={`/subjects/${recommendation.subjectId}`}>
              <Button
                variant="accent"
                size="sm"
                rightIcon={ArrowRight}
                className="w-full"
              >
                Add Units &amp; Topics
              </Button>
            </Link>
          ) : (
            <Button
              variant="accent"
              size="md"
              leftIcon={Play}
              onClick={() => onStartStudying?.(recommendation)}
            >
              Start Studying
            </Button>
          )}

          {!isSetup && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={CheckCircle2}
              isLoading={busy}
              onClick={() => onMarkCompleted?.(recommendation)}
            >
              Mark Completed
            </Button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={RefreshCw}
              disabled={totalCandidates <= 1}
              onClick={() => onChangeRecommendation?.()}
            >
              Change
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={AlarmClockOff}
              onClick={() => onSnooze?.(recommendation)}
            >
              Snooze
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
