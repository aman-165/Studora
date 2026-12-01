import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Eye,
  Plus,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { DIFFICULTY_LEVELS } from '@/lib/constants';
import {
  bulkInsertTopicQuestions,
  createTopicQuestion,
  deleteTopicQuestion,
  fetchTopicQuestions,
  recordRecallPractice,
} from '@/services/questionService';
import { generatePracticeQuestionsForTopic } from '@/services/ai/questionBankEngine';
import {
  computeRecallSessionStats,
  QUESTION_TYPES,
} from '@/utils/recallUtils';
import { CONFIDENCE_LABELS } from '@/utils/topicMastery';

export function TopicRecallModal({
  isOpen,
  onClose,
  subjectId,
  examDate = null,
  topic = null,
  onCompleted,
}) {
  const { user } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('recall'); // 'recall' | 'bank'
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Active recall runner state
  const [cardIndex, setCardIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [mistakeDraft, setMistakeDraft] = useState('');
  const [responses, setResponses] = useState([]);
  const [confidenceRating, setConfidenceRating] = useState('3');
  const [savingPractice, setSavingPractice] = useState(false);

  // Add Question form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [questionType, setQuestionType] = useState('Short Answer');
  const [difficulty, setDifficulty] = useState('Medium');
  const [marks, setMarks] = useState('5');
  const [tags, setTags] = useState('');
  const [formError, setFormError] = useState('');
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [generatingPractice, setGeneratingPractice] = useState(false);

  const loadQuestions = useCallback(async () => {
    if (!user?.id || !topic?.id) return;
    setLoading(true);
    setLoadError('');
    try {
      const list = await fetchTopicQuestions(user.id, {
        subjectId,
        topicId: topic.id,
      });
      setQuestions(list);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load topic questions.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, subjectId, topic?.id]);

  useEffect(() => {
    if (!isOpen || !topic?.id) return;
    setTab('recall');
    setCardIndex(0);
    setRevealed(false);
    setMistakeDraft('');
    setResponses([]);
    setConfidenceRating(String(topic.confidence_rating || 3));
    setShowAddForm(false);
    setFormError('');
    loadQuestions();
  }, [isOpen, topic, loadQuestions]);

  const stats = useMemo(() => computeRecallSessionStats(responses), [responses]);
  const practiceFinished =
    questions.length > 0 && cardIndex >= questions.length;
  const activeCard = !practiceFinished ? questions[cardIndex] : null;

  useEffect(() => {
    if (stats.totalAnswered > 0) {
      setConfidenceRating(String(stats.suggestedConfidence));
    }
  }, [stats]);

  const handleGradeCard = (recalled) => {
    if (!activeCard) return;
    setResponses((prev) => [
      ...prev.filter((r) => r.questionId !== activeCard.id),
      {
        questionId: activeCard.id,
        recalled,
        mistakeNote: recalled ? '' : mistakeDraft,
      },
    ]);
    setRevealed(false);
    setMistakeDraft('');
    setCardIndex((prev) => prev + 1);
  };

  const handleFinishPractice = async () => {
    if (!topic) return;
    setSavingPractice(true);
    try {
      const result = await recordRecallPractice(user?.id, {
        topic: { ...topic, examDate },
        questions,
        responses,
        confidenceRating: Number(confidenceRating || 3),
        examDate,
      });
      toast.success(
        'Recall session recorded',
        result.plan.completedCycle
          ? `${topic.title} completed the spaced revision cycle (${result.stats.recallAccuracy}% recall).`
          : `Next review for ${topic.title} scheduled for ${result.plan.nextRevisionDate}.`
      );
      onCompleted?.();
      onClose();
    } catch (err) {
      toast.error('Could not save recall session', err?.message || 'Please try again.');
    } finally {
      setSavingPractice(false);
    }
  };

  const handleCreateQuestion = async (e) => {
    e.preventDefault();
    if (!questionText.trim()) {
      setFormError('Question prompt is required.');
      return;
    }

    setSavingQuestion(true);
    setFormError('');
    try {
      await createTopicQuestion(user?.id, {
        subject_id: subjectId,
        topic_id: topic.id,
        question_text: questionText,
        answer_text: answerText,
        question_type: questionType,
        difficulty,
        marks: Number(marks || 5),
        tags,
      });
      toast.success('Question saved to bank', questionType);
      setQuestionText('');
      setAnswerText('');
      setTags('');
      setShowAddForm(false);
      await loadQuestions();
    } catch (err) {
      setFormError(err?.message || 'Could not save question.');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (qId) => {
    try {
      await deleteTopicQuestion(qId, user?.id);
      toast.info('Question removed', 'Question bank updated.');
      await loadQuestions();
    } catch (err) {
      toast.error('Delete failed', err?.message || 'Could not remove question.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={topic ? `Active Recall & Question Bank — ${topic.title}` : 'Topic Recall'}
      description="Test your recall from memory, track mistakes, and save exam questions for this topic."
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="inline-flex rounded-lg border border-border bg-bg p-1">
            {[
              { id: 'recall', label: 'Active Recall' },
              { id: 'bank', label: `Question Bank (${questions.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? 'bg-surface text-primary shadow-xs'
                    : 'text-text-secondary hover:text-primary'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'bank' && !loadError && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={Sparkles}
                isLoading={generatingPractice}
                onClick={async () => {
                  setGeneratingPractice(true);
                  try {
                    const res = await generatePracticeQuestionsForTopic({
                      topic,
                      subjectId,
                      count: 3,
                    });
                    if (res.questions.length > 0) {
                      await bulkInsertTopicQuestions(user?.id, res.questions);
                      toast.success(
                        'AI Practice Questions Added',
                        'Tagged separately as AI Practice (not official exam questions).'
                      );
                      await loadQuestions();
                    }
                  } catch (err) {
                    toast.error(
                      'Generation failed',
                      err?.message || 'Could not generate practice questions.'
                    );
                  } finally {
                    setGeneratingPractice(false);
                  }
                }}
              >
                AI Practice Questions
              </Button>
              <Button
                variant="accent"
                size="sm"
                leftIcon={Plus}
                onClick={() => setShowAddForm((prev) => !prev)}
              >
                {showAddForm ? 'Cancel' : 'Add Question'}
              </Button>
            </div>
          )}
        </div>

        {loadError && (
          <div
            role="alert"
            className="rounded-xl border border-warning-border bg-warning-soft/60 p-3.5 text-xs text-primary"
          >
            {loadError}
          </div>
        )}

        {tab === 'recall' ? (
          loading ? (
            <p className="py-8 text-center text-xs text-text-muted">
              Loading recall deck...
            </p>
          ) : questions.length === 0 ? (
            <div className="space-y-4 rounded-xl border border-border bg-bg/50 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <Brain className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-primary">
                    Quick Self-Check (Concept Blurting)
                  </h4>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    Explain key concepts or formulas for <strong>{topic?.title}</strong> from memory without checking notes, then rate how clearly you recalled it. You can also build a question bank for timed flashcards later.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Recall Confidence"
                  value={confidenceRating}
                  onChange={(e) => setConfidenceRating(e.target.value)}
                  options={Object.entries(CONFIDENCE_LABELS).map(
                    ([value, label]) => ({ value, label })
                  )}
                />
                <div className="flex items-end gap-2">
                  <Button
                    variant="accent"
                    size="sm"
                    leftIcon={CheckCircle2}
                    isLoading={savingPractice}
                    onClick={handleFinishPractice}
                  >
                    Record Recall &amp; Schedule Next
                  </Button>
                  {!loadError && (
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={Plus}
                      onClick={() => {
                        setTab('bank');
                        setShowAddForm(true);
                      }}
                    >
                      Add Questions
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ) : practiceFinished ? (
            <div className="space-y-4 rounded-xl border border-success-border bg-success-soft/45 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4.5 w-4.5 text-success" />
                  <h4 className="text-sm font-bold text-primary">
                    Recall Practice Complete
                  </h4>
                </div>
                <Badge variant="success" size="sm">
                  {stats.recalledCount}/{stats.totalAnswered} Recalled ({stats.recallAccuracy}%)
                </Badge>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Final Confidence Rating"
                  value={confidenceRating}
                  onChange={(e) => setConfidenceRating(e.target.value)}
                  options={Object.entries(CONFIDENCE_LABELS).map(
                    ([value, label]) => ({ value, label })
                  )}
                />
                <div className="flex items-end gap-2">
                  <Button
                    variant="accent"
                    size="sm"
                    leftIcon={CheckCircle2}
                    isLoading={savingPractice}
                    onClick={handleFinishPractice}
                  >
                    Save &amp; Schedule Revision
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setCardIndex(0);
                      setResponses([]);
                      setRevealed(false);
                    }}
                  >
                    Restart
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-border bg-bg/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-text-muted">
                  Question {cardIndex + 1} of {questions.length}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="accent" size="sm">
                    {activeCard.question_type}
                  </Badge>
                  <Badge variant="neutral" size="sm">
                    {activeCard.difficulty} · {activeCard.marks}m
                  </Badge>
                  {activeCard.source_type === 'extracted' && (
                    <Badge variant="success" size="sm">
                      Extracted Source
                    </Badge>
                  )}
                  {activeCard.source_type === 'ai_generated' && (
                    <Badge variant="warning" size="sm">
                      AI Practice (Non-Exam)
                    </Badge>
                  )}
                </div>
              </div>

              <p className="text-sm font-semibold text-primary">
                {activeCard.question_text}
              </p>

              {activeCard.last_mistake_note && !revealed && (
                <p className="rounded-lg border border-warning-border bg-warning-soft/40 px-2.5 py-1.5 text-[11px] text-text-secondary">
                  Last mistake note: {activeCard.last_mistake_note}
                </p>
              )}

              {!revealed ? (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={Eye}
                  onClick={() => setRevealed(true)}
                >
                  Reveal Answer
                </Button>
              ) : (
                <div className="space-y-3 border-t border-border pt-3">
                  <div className="rounded-lg border border-border bg-surface p-3 text-xs text-primary">
                    <p className="mb-1 text-[10px] font-semibold uppercase text-text-muted">
                      Answer / Key Points
                    </p>
                    <p className="whitespace-pre-wrap">
                      {activeCard.answer_text || 'No saved answer text for this card.'}
                    </p>
                  </div>

                  <Input
                    label="Mistake Note (Optional if missed)"
                    placeholder="Formula step or edge case forgotten..."
                    value={mistakeDraft}
                    onChange={(e) => setMistakeDraft(e.target.value)}
                  />

                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={XCircle}
                      onClick={() => handleGradeCard(false)}
                    >
                      Missed
                    </Button>
                    <Button
                      variant="accent"
                      size="sm"
                      leftIcon={CheckCircle2}
                      onClick={() => handleGradeCard(true)}
                    >
                      Recalled Correctly
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )
        ) : (
          /* Question Bank Tab */
          <div className="space-y-4">
            {showAddForm && (
              <form
                noValidate
                onSubmit={handleCreateQuestion}
                className="space-y-3 rounded-xl border border-accent-border bg-accent-soft/25 p-4"
              >
                {formError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
                  >
                    {formError}
                  </p>
                )}

                <Textarea
                  label="Question Prompt"
                  required
                  rows={2}
                  placeholder="Enter MCQ stem, derivation question, numerical problem, or past paper prompt..."
                  value={questionText}
                  onChange={(e) => {
                    setQuestionText(e.target.value);
                    if (formError) setFormError('');
                  }}
                />

                <Textarea
                  label="Answer / Solution Outline"
                  rows={2}
                  placeholder="Key formulas, marking scheme bullets, or final answer..."
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <Select
                    label="Type"
                    value={questionType}
                    onChange={(e) => setQuestionType(e.target.value)}
                    options={QUESTION_TYPES}
                  />
                  <Select
                    label="Difficulty"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    options={DIFFICULTY_LEVELS}
                  />
                  <Input
                    label="Marks"
                    type="number"
                    min="1"
                    max="100"
                    value={marks}
                    onChange={(e) => setMarks(e.target.value)}
                  />
                  <Input
                    label="Tags"
                    placeholder="e.g. pyq, ch3"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAddForm(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="accent"
                    size="sm"
                    isLoading={savingQuestion}
                  >
                    Save Question
                  </Button>
                </div>
              </form>
            )}

            {questions.length === 0 ? (
              <EmptyState
                icon={Brain}
                title="No questions saved for this topic yet"
                description="Save MCQs, past exam questions, or numerical problems to practice active recall."
                actionLabel={loadError ? undefined : 'Add First Question'}
                onAction={loadError ? undefined : () => setShowAddForm(true)}
              />
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {questions.map((q) => {
                  const pct =
                    q.practice_count > 0
                      ? Math.round((q.correct_count / q.practice_count) * 100)
                      : null;

                  return (
                    <div
                      key={q.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface p-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="accent" size="sm">
                            {q.question_type}
                          </Badge>
                          <Badge variant="neutral" size="sm">
                            {q.difficulty} · {q.marks}m
                          </Badge>
                          {q.source_type === 'extracted' && (
                            <Badge variant="success" size="sm">
                              Extracted Source
                            </Badge>
                          )}
                          {q.source_type === 'ai_generated' && (
                            <Badge variant="warning" size="sm">
                              AI Practice
                            </Badge>
                          )}
                          {pct !== null && (
                            <Badge
                              variant={pct >= 75 ? 'success' : 'warning'}
                              size="sm"
                            >
                              {pct}% accuracy ({q.practice_count}x)
                            </Badge>
                          )}
                          {q.tags && (
                            <span className="text-[11px] text-text-muted">
                              #{q.tags}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-primary sm:text-sm">
                          {q.question_text}
                        </p>
                        {q.last_mistake_note && (
                          <p className="text-[11px] text-warning">
                            Mistake note: {q.last_mistake_note}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q.id)}
                        aria-label="Delete question"
                        className="rounded-lg p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
