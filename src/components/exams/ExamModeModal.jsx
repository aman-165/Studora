import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Clock,
  FileQuestion,
  Flame,
  HelpCircle,
  Play,
  RotateCcw,
} from 'lucide-react';
import { Badge, Button, Modal, ProgressBar } from '@/components/common';
import { QuizRunnerModal } from '@/components/subjects/QuizRunnerModal';
import { ROUTES } from '@/lib/constants';
import { formatCountdown, toLocalDateString } from '@/utils/dateUtils';
import { isRevisionDue } from '@/utils/revisionScheduler';

export function ExamModeModal({ isOpen, onClose, exam, subject = null }) {
  const navigate = useNavigate();
  const [quizOpen, setQuizOpen] = useState(false);
  if (!exam) return null;

  const resolvedSubject = subject || exam.subjectDetails || null;
  const insights = exam.questionInsights || {
    totalQuestions: 0,
    extractedCount: 0,
    aiGeneratedCount: 0,
    recurringCount: 0,
    recurringClusters: [],
    highYieldTopics: [],
  };

  const todayStr = toLocalDateString(new Date());
  const units = [...(subject?.units || [])].sort(
    (a, b) => (a.unit_number || 0) - (b.unit_number || 0)
  );
  const allTopics = units.flatMap((u) =>
    (u.topics || []).map((t) => ({
      ...t,
      unitNumber: u.unit_number,
      unitTitle: u.title,
    }))
  );

  const urgentTopics = allTopics
    .filter((t) => t.status !== 'Completed' || isRevisionDue(t, todayStr))
    .slice(0, 8);
  const revisionTopics = allTopics.filter(
    (t) => t.status === 'Needs Revision' || isRevisionDue(t, todayStr)
  );

  const launchTopicFocus = (topic) => {
    onClose?.();
    navigate(ROUTES.FOCUS, {
      state: {
        subjectId: exam.subject_id,
        topicId: topic?.id || '',
        topicTitle: topic ? topic.title : `${exam.exam_name} Cram Session`,
        durationMinutes: topic?.estimated_duration || 40,
      },
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={`Exam Mode · ${exam.exam_name}`}
      description="Focused exam-week command center: remaining syllabus topics, due revisions, and readiness drivers."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Link to={`/subjects/${exam.subject_id}`} onClick={onClose}>
              <Button variant="outline" size="sm" leftIcon={BookOpen}>
                Open Full Syllabus
              </Button>
            </Link>
            {resolvedSubject && allTopics.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={HelpCircle}
                onClick={() => setQuizOpen(true)}
              >
                Practice Quiz
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Exit Exam Mode
            </Button>
            <Button
              variant="accent"
              size="sm"
              leftIcon={Play}
              onClick={() => launchTopicFocus(urgentTopics[0] || null)}
            >
              Start Focus Sprint
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Top Exam Snapshot Strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-bg p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-text-muted">
              <Calendar className="h-3.5 w-3.5 text-accent" />
              Countdown
            </div>
            <p className="mt-1 font-display text-lg font-bold text-primary">
              {formatCountdown(exam.daysRemaining)}
            </p>
            <p className="text-[11px] text-text-muted">
              {exam.exam_date} · {exam.exam_type}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-bg p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-text-muted">
              <span>Readiness</span>
              {exam.readiness && (
                <Badge variant={exam.readiness.statusTone} size="sm">
                  {exam.readiness.statusLabel}
                </Badge>
              )}
            </div>
            <p className="mt-1 tabular-nums font-display text-lg font-bold text-primary">
              {exam.readiness?.readinessScore ?? exam.completionPercentage}%
            </p>
            <ProgressBar
              value={exam.readiness?.readinessScore ?? exam.completionPercentage}
              variant={exam.readiness?.statusTone || 'accent'}
              size="sm"
              className="mt-1.5"
            />
          </div>

          <div className="rounded-xl border border-border bg-bg p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-text-muted">
              <span>Pace Forecast</span>
              {exam.riskPrediction && (
                <Badge variant={exam.riskPrediction.tone} size="sm">
                  {exam.riskPrediction.category}
                </Badge>
              )}
            </div>
            <p className="mt-1 text-xs font-medium text-primary">
              {exam.pendingTopics} pending topic
              {exam.pendingTopics === 1 ? '' : 's'}
            </p>
            <p className="mt-0.5 text-[11px] text-text-secondary">
              {exam.riskPrediction?.explanation || 'Keep steady daily review.'}
            </p>
          </div>
        </div>

        {/* High-Impact Remaining & Weak Topics */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-accent" />
              <h4 className="text-xs font-bold uppercase tracking-wide text-primary">
                Priority Exam Topics ({urgentTopics.length})
              </h4>
            </div>
            {revisionTopics.length > 0 && (
              <Badge variant="warning" size="sm">
                <RotateCcw className="mr-1 h-3 w-3" />
                {revisionTopics.length} due for revision
              </Badge>
            )}
          </div>

          {urgentTopics.length === 0 ? (
            <div className="rounded-xl border border-success-border bg-success-soft/40 p-4 text-xs text-primary">
              All syllabus topics for <strong>{exam.subjectName}</strong> are complete and up to date. Focus on timed mock tests!
            </div>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {urgentTopics.map((topic) => {
                const needsReview =
                  topic.status === 'Needs Revision' ||
                  isRevisionDue(topic, todayStr);
                return (
                  <div
                    key={topic.id}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-primary sm:text-sm">
                          {topic.title}
                        </span>
                        <Badge
                          variant={needsReview ? 'warning' : 'neutral'}
                          size="sm"
                        >
                          {needsReview ? 'Revision Due' : topic.status}
                        </Badge>
                        <Badge variant="neutral" size="sm">
                          {topic.difficulty}
                        </Badge>
                      </div>
                      <p className="mt-0.5 flex items-center gap-2 text-[11px] text-text-muted">
                        <span>
                          Unit {topic.unitNumber}: {topic.unitTitle}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3 w-3" />
                          {topic.estimated_duration}m
                        </span>
                      </p>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={Play}
                      onClick={() => launchTopicFocus(topic)}
                    >
                      Focus
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Question Bank & Past-Paper Insights */}
        {(insights.totalQuestions > 0 || exam.avgQuizAccuracy !== null) && (
          <div className="space-y-2.5 rounded-xl border border-border bg-bg p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary">
                <FileQuestion className="h-4 w-4 text-accent" />
                Question Bank &amp; Past-Paper Intelligence
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default" size="sm">
                  {insights.extractedCount} Past Paper / Source
                </Badge>
                <Badge variant="accent" size="sm">
                  {insights.recurringCount} Recurring
                </Badge>
                {exam.avgQuizAccuracy !== null && exam.avgQuizAccuracy !== undefined && (
                  <Badge
                    variant={exam.avgQuizAccuracy >= 70 ? 'success' : 'warning'}
                    size="sm"
                  >
                    {exam.avgQuizAccuracy}% Quiz Accuracy
                  </Badge>
                )}
              </div>
            </div>

            {insights.recurringClusters.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-text-muted">
                  Recurring Questions Across Papers
                </p>
                {insights.recurringClusters.slice(0, 3).map((cluster, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                  >
                    <span className="line-clamp-2 text-primary">
                      {cluster.representativeText}
                    </span>
                    <Badge variant="warning" size="sm">
                      {cluster.occurrenceCount}x ({cluster.avgMarks}m)
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            {insights.highYieldTopics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                <span className="font-semibold text-text-muted">High-Yield Topics:</span>
                {insights.highYieldTopics.slice(0, 4).map((t) => (
                  <Badge key={t.topicId} variant="accent" size="sm">
                    {t.topicTitle} ({t.totalMarks}m)
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Weaknesses & Warnings */}
        {exam.readiness?.weaknesses?.length > 0 && (
          <div className="rounded-xl border border-warning-border bg-warning-soft/35 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <AlertTriangle className="h-4 w-4 text-warning" />
              Key Exam-Day Risks
            </div>
            <ul className="mt-1.5 space-y-1 text-xs text-text-secondary">
              {exam.readiness.weaknesses.map((w) => (
                <li key={w}>• {w}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {resolvedSubject && (
        <QuizRunnerModal
          isOpen={quizOpen}
          onClose={() => setQuizOpen(false)}
          subject={resolvedSubject}
          initialScopeType="subject"
        />
      )}
    </Modal>
  );
}
