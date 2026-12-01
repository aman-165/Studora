import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  LoadingSpinner,
  Modal,
  Select,
} from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import {
  collectScopedTopics,
  generateQuizSession,
  submitQuizAttemptAndAdapt,
} from '@/services/ai/quizService';

export function QuizRunnerModal({
  isOpen,
  onClose,
  subjects = [],
  subject = null,
  unit = null,
  topic = null,
  initialScopeType = 'topic',
  onCompleted,
}) {
  const { user } = useAuth();
  const toast = useToast();

  const [scopeType, setScopeType] = useState(initialScopeType);
  const [questionCount, setQuestionCount] = useState('5');
  const [stage, setStage] = useState('config'); // 'config' | 'loading' | 'active' | 'results'
  const [quizMode, setQuizMode] = useState('local_fallback');
  const [questions, setQuestions] = useState([]);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [evaluation, setEvaluation] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setScopeType(initialScopeType);
    setQuestionCount(initialScopeType === 'topic' ? '4' : '6');
    setStage('config');
    setQuestions([]);
    setSelectedAnswers({});
    setEvaluation(null);
    setSubmitting(false);
  }, [isOpen, initialScopeType]);

  const scopeOptions = useMemo(() => {
    const opts = [];
    if (topic) opts.push({ value: 'topic', label: `Topic: ${topic.title}` });
    if (unit) opts.push({ value: 'unit', label: `Unit ${unit.unit_number}: ${unit.title}` });
    if (subject) opts.push({ value: 'subject', label: `Subject: ${subject.name}` });
    if (subjects.length > 0) {
      opts.push({ value: 'syllabus', label: 'Entire Active Syllabus' });
    }
    return opts;
  }, [topic, unit, subject, subjects]);

  const scopedTopics = useMemo(
    () =>
      collectScopedTopics({
        subjects,
        subject,
        unit,
        topic,
        scopeType,
      }),
    [subjects, subject, unit, topic, scopeType]
  );

  const topicsById = useMemo(() => {
    const map = {};
    for (const t of scopedTopics) {
      if (t?.id) map[t.id] = t;
    }
    return map;
  }, [scopedTopics]);

  const scopeLabel = useMemo(
    () =>
      scopeOptions.find((o) => o.value === scopeType)?.label ||
      subject?.name ||
      'Study Quiz',
    [scopeOptions, scopeType, subject]
  );

  const handleStartQuiz = async () => {
    setStage('loading');
    try {
      const res = await generateQuizSession({
        userId: user?.id,
        scopeType,
        topics: scopedTopics,
        count: Number(questionCount || 5),
      });
      setQuestions(res.questions);
      setQuizMode(res.mode);
      setSelectedAnswers({});
      setStage('active');
    } catch (err) {
      toast.error('Quiz generation failed', err?.message || 'Could not create quiz.');
      setStage('config');
    }
  };

  const answeredCount = questions.filter(
    (q) => typeof selectedAnswers[q.id] === 'number'
  ).length;

  const handleSubmitQuiz = async () => {
    setSubmitting(true);
    try {
      const result = await submitQuizAttemptAndAdapt({
        userId: user?.id,
        subjectId: subject?.id || null,
        scopeType,
        scopeLabel,
        questions,
        selectedAnswers,
        topicsById,
        examDate: subject?.effectiveExamDate || subject?.exam_date || null,
      });
      setEvaluation(result);
      setStage('results');
      toast.success(
        `Quiz completed: ${result.scorePct}%`,
        'Topic confidence, mastery, and revision schedules updated.'
      );
      onCompleted?.(result);
    } catch (err) {
      toast.error('Could not record quiz', err?.message || 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : onClose}
      size="lg"
      title={`Adaptive Quiz — ${scopeLabel}`}
      description="Quiz results automatically update topic confidence, recall mastery, weakness tracking, and spaced revision dates."
      footer={
        stage === 'config' ? (
          <>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="accent"
              leftIcon={Sparkles}
              disabled={scopedTopics.length === 0}
              onClick={handleStartQuiz}
            >
              Start Quiz
            </Button>
          </>
        ) : stage === 'active' ? (
          <>
            <Button variant="outline" onClick={() => setStage('config')} disabled={submitting}>
              Back
            </Button>
            <Button
              variant="accent"
              leftIcon={CheckCircle2}
              isLoading={submitting}
              disabled={answeredCount < questions.length}
              onClick={handleSubmitQuiz}
            >
              Submit Answers ({answeredCount}/{questions.length})
            </Button>
          </>
        ) : stage === 'results' ? (
          <Button variant="accent" onClick={onClose}>
            Done
          </Button>
        ) : null
      }
    >
      {stage === 'config' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {scopeOptions.length > 0 && (
              <Select
                label="Quiz Scope"
                value={scopeType}
                options={scopeOptions}
                onChange={(e) => setScopeType(e.target.value)}
              />
            )}
            <Select
              label="Questions"
              value={questionCount}
              onChange={(e) => setQuestionCount(e.target.value)}
              options={[
                { value: '4', label: '4 questions (Quick check)' },
                { value: '6', label: '6 questions (Balanced)' },
                { value: '10', label: '10 questions (Deep review)' },
              ]}
            />
          </div>

          <div className="rounded-xl border border-border bg-bg/60 p-3.5 text-xs text-text-secondary space-y-1">
            <p className="font-semibold text-primary">
              Ready across {scopedTopics.length} syllabus topic(s)
            </p>
            <p>
              Generated quiz prompts are tagged as AI practice questions and never alter your uploaded exam papers.
            </p>
          </div>
        </div>
      )}

      {stage === 'loading' && (
        <div className="flex flex-col items-center gap-3 py-10">
          <LoadingSpinner size="lg" />
          <p className="text-xs text-text-secondary">Generating scoped quiz questions...</p>
        </div>
      )}

      {stage === 'active' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <Badge variant="warning" size="sm">
              AI Practice Quiz (Not Official Exam)
            </Badge>
            <span className="text-text-muted">
              {quizMode === 'ai' ? 'AI Generated' : 'Adaptive Local Quiz'} ·{' '}
              {answeredCount}/{questions.length} answered
            </span>
          </div>

          <div className="max-h-96 space-y-4 overflow-y-auto pr-1">
            {questions.map((q, qIdx) => (
              <div
                key={q.id}
                className="space-y-2.5 rounded-xl border border-border bg-surface p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                    <HelpCircle className="h-3.5 w-3.5" />
                    Question {qIdx + 1} · {q.topic_title}
                  </span>
                  <Badge variant="neutral" size="sm">
                    {q.difficulty}
                  </Badge>
                </div>

                <p className="text-xs font-semibold text-primary sm:text-sm">
                  {q.question}
                </p>

                <div className="space-y-1.5">
                  {q.options.map((opt, optIdx) => {
                    const selected = selectedAnswers[q.id] === optIdx;
                    return (
                      <label
                        key={optIdx}
                        className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                          selected
                            ? 'border-accent-border bg-accent-soft/45 font-medium text-primary'
                            : 'border-border bg-bg/50 text-text-secondary hover:bg-bg-subtle'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`quiz-${q.id}`}
                          checked={selected}
                          onChange={() =>
                            setSelectedAnswers((prev) => ({
                              ...prev,
                              [q.id]: optIdx,
                            }))
                          }
                          className="mt-0.5 text-accent"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {stage === 'results' && evaluation && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg/60 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-primary">
                  Score: {evaluation.scorePct}% ({evaluation.correctCount}/
                  {evaluation.totalQuestions})
                </p>
                <p className="text-xs text-text-secondary">
                  Topic mastery, confidence &amp; spaced revisions automatically updated.
                </p>
              </div>
            </div>
            <Badge
              variant={
                evaluation.scorePct >= 75
                  ? 'success'
                  : evaluation.scorePct >= 50
                    ? 'warning'
                    : 'danger'
              }
              size="md"
            >
              {evaluation.scorePct >= 75
                ? 'Strong Recall'
                : evaluation.scorePct >= 50
                  ? 'Needs Reinforcement'
                  : 'Priority Weak Area'}
            </Badge>
          </div>

          {evaluation.topicUpdates.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-primary">
                Adapted Topic Schedules &amp; Weakness Breakdown
              </p>
              <div className="space-y-1.5">
                {evaluation.topicUpdates.map((upd) => (
                  <div
                    key={upd.topicId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-primary">
                      {upd.topicTitle}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={upd.isWeak ? 'warning' : 'success'}
                        size="sm"
                      >
                        {upd.accuracy}% · Conf {upd.suggestedConfidence}/5
                      </Badge>
                      {upd.needsRevisionFlag && (
                        <Badge variant="danger" size="sm">
                          <AlertTriangle className="mr-1 inline h-3 w-3" />
                          Flagged Needs Revision
                        </Badge>
                      )}
                      {upd.nextRevisionDate && (
                        <span className="text-[11px] text-text-muted">
                          Next Rev: {upd.nextRevisionDate}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {evaluation.gradedQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-lg border border-border bg-bg/50 p-2.5 text-xs"
              >
                <div className="flex items-start gap-2">
                  {q.is_correct ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                  )}
                  <div className="space-y-0.5">
                    <p className="font-semibold text-primary">
                      Q{idx + 1}. {q.question}
                    </p>
                    <p className="text-text-secondary">
                      Correct: <strong>{q.options[q.correct_index]}</strong>
                    </p>
                    {q.explanation && (
                      <p className="text-[11px] text-text-muted">{q.explanation}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
