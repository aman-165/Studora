import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  LoadingSpinner,
  Modal,
  Select,
  Textarea,
} from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { DIFFICULTY_LEVELS } from '@/lib/constants';
import { extractQuestionsFromExamDocument } from '@/services/ai/questionBankEngine';
import { bulkInsertTopicQuestions } from '@/services/questionService';
import { downloadTextFile } from '@/utils/exportUtils';
import { QUESTION_TYPES } from '@/utils/recallUtils';

export function ImportExamPaperModal({
  isOpen,
  onClose,
  userId,
  subjects = [],
  onImported,
}) {
  const toast = useToast();

  const [subjectId, setSubjectId] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [file, setFile] = useState(null);
  const [pastedText, setPastedText] = useState('');
  const [stage, setStage] = useState('upload'); // 'upload' | 'processing' | 'preview'
  const [questions, setQuestions] = useState([]);
  const [extractMode, setExtractMode] = useState('local_fallback');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSubjectId(subjects[0]?.id || '');
    setSourceLabel('');
    setFile(null);
    setPastedText('');
    setStage('upload');
    setQuestions([]);
    setErrorMsg('');
    setSaving(false);
  }, [isOpen, subjects]);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === subjectId) || null,
    [subjects, subjectId]
  );

  const { topicOptions, topicUnitMap } = useMemo(() => {
    const opts = [{ value: '', label: 'Subject-level (Unmapped)' }];
    const map = {};
    for (const unit of activeSubject?.units || []) {
      for (const topic of unit.topics || []) {
        if (topic.parent_topic_id) continue;
        map[topic.id] = unit.id;
        opts.push({
          value: topic.id,
          label: `Unit ${unit.unit_number}: ${topic.title}`,
        });
      }
    }
    return { topicOptions: opts, topicUnitMap: map };
  }, [activeSubject]);

  const handleExtract = async () => {
    if (!activeSubject) {
      setErrorMsg('Select a subject before extracting exam questions.');
      return;
    }
    if (!file && !pastedText.trim()) {
      setErrorMsg('Upload a previous exam paper (PDF/DOCX/TXT/Image) or paste questions.');
      return;
    }

    setStage('processing');
    setErrorMsg('');
    try {
      const res = await extractQuestionsFromExamDocument({
        userId,
        subject: activeSubject,
        file,
        pastedText,
        sourceLabel: sourceLabel || file?.name || 'Past Exam Paper',
      });

      if (!res.questions.length) {
        setStage('upload');
        setErrorMsg(
          'No numbered or distinct questions were detected. Try formatting questions as "Q1. ..." or paste clearer text.'
        );
        return;
      }

      setQuestions(res.questions);
      setExtractMode(res.mode);
      setStage('preview');
    } catch (err) {
      setStage('upload');
      setErrorMsg(err?.message || 'Failed to extract exam questions.');
    }
  };

  const updateQuestion = (idx, updates) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...updates } : q))
    );
  };

  const selectedCount = questions.filter(
    (q) => q.selected !== false && q.question_text.trim()
  ).length;

  const handleSaveQuestions = async () => {
    const toInsert = questions.filter(
      (q) => q.selected !== false && q.question_text.trim()
    );
    if (!toInsert.length) return;

    setSaving(true);
    setErrorMsg('');
    try {
      const inserted = await bulkInsertTopicQuestions(userId, toInsert);
      toast.success(
        'Questions added to Question Bank',
        `Saved ${inserted.length} extracted question${
          inserted.length === 1 ? '' : 's'
        } tagged Extracted from Source.`
      );
      onImported?.();
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not save extracted questions.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={saving ? undefined : onClose}
      size="xl"
      title="Import Exam Paper & Extract Questions"
      description="Upload past exam papers or question banks. Extracted questions are tagged separately from AI-generated practice prompts."
      footer={
        stage === 'upload' ? (
          <>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="accent"
              leftIcon={Sparkles}
              onClick={handleExtract}
              disabled={!subjectId || (!file && !pastedText.trim())}
            >
              Extract Questions
            </Button>
          </>
        ) : stage === 'processing' ? (
          <Button variant="outline" onClick={() => setStage('upload')}>
            Back
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={() => setStage('upload')} disabled={saving}>
              Back
            </Button>
            <Button
              variant="accent"
              leftIcon={CheckCircle2}
              isLoading={saving}
              disabled={selectedCount === 0}
              onClick={handleSaveQuestions}
            >
              Save {selectedCount} Extracted Question{selectedCount === 1 ? '' : 's'}
            </Button>
          </>
        )
      }
    >
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-danger-border bg-danger-soft/50 px-3 py-2 text-xs text-danger"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {stage === 'upload' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Target Subject"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              options={subjects.map((s) => ({
                value: s.id,
                label: s.name,
              }))}
            />
            <Input
              label="Paper / Source Title"
              placeholder="e.g. Fall 2025 Final Paper"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border-strong bg-bg/60 p-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-primary">
                Upload Exam Paper (PDF, DOCX, TXT, Image)
              </p>
              {file && (
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-accent">
                  <FileText className="h-3.5 w-3.5" />
                  {file.name}
                </p>
              )}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-text-inverse">
              <Upload className="h-3.5 w-3.5" />
              <span>Choose File</span>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setFile(f);
                    if (!sourceLabel) setSourceLabel(f.name);
                    setErrorMsg('');
                  }
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>
          </div>

          <Textarea
            label="Or Paste Exam Paper Text"
            rows={6}
            placeholder="Q1. Explain deadlock prevention vs avoidance strategies. (10 marks)&#10;Q2. Calculate turnaround time for FCFS scheduling... (5 marks)"
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
          />
        </div>
      )}

      {stage === 'processing' && (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <LoadingSpinner size="lg" />
          <p className="text-xs font-medium text-text-secondary">
            Extracting questions and matching against syllabus topics...
          </p>
        </div>
      )}

      {stage === 'preview' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg/60 p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success" size="sm">
                Provenance: Extracted from Source
              </Badge>
              <Badge variant="accent" size="sm">
                {extractMode === 'ai' ? 'AI Structured' : 'Local Paper Parser'}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-text-secondary">
                {selectedCount} of {questions.length} selected
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const payload = questions.filter((q) => q.selected !== false);
                  downloadTextFile(
                    `${(activeSubject?.name || 'exam-questions').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`,
                    JSON.stringify(payload, null, 2),
                    'application/json;charset=utf-8'
                  );
                  toast.info('Questions exported', 'Downloaded JSON backup.');
                }}
              >
                Export JSON
              </Button>
            </div>
          </div>

          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            {questions.map((q, idx) => (
              <div
                key={q.tempId}
                className="space-y-2 rounded-xl border border-border bg-surface p-3"
              >
                <div className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={q.selected !== false}
                    onChange={(e) =>
                      updateQuestion(idx, { selected: e.target.checked })
                    }
                    className="mt-1 h-4 w-4 rounded border-border-strong text-accent"
                  />
                  <Textarea
                    rows={2}
                    containerClassName="flex-1"
                    value={q.question_text}
                    onChange={(e) =>
                      updateQuestion(idx, { question_text: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setQuestions((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove question"
                    className="rounded p-1.5 text-text-muted hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 pl-6 sm:grid-cols-4">
                  <Select
                    aria-label="Mapped Topic"
                    value={q.topic_id || ''}
                    options={topicOptions}
                    onChange={(e) => {
                      const nextTopicId = e.target.value || null;
                      updateQuestion(idx, {
                        topic_id: nextTopicId,
                        unit_id: nextTopicId ? topicUnitMap[nextTopicId] || null : null,
                      });
                    }}
                  />
                  <Select
                    aria-label="Question Type"
                    value={q.question_type}
                    options={QUESTION_TYPES}
                    onChange={(e) =>
                      updateQuestion(idx, { question_type: e.target.value })
                    }
                  />
                  <Select
                    aria-label="Difficulty"
                    value={q.difficulty}
                    options={DIFFICULTY_LEVELS}
                    onChange={(e) =>
                      updateQuestion(idx, { difficulty: e.target.value })
                    }
                  />
                  <Input
                    aria-label="Marks"
                    type="number"
                    min="1"
                    max="100"
                    value={q.marks}
                    onChange={(e) =>
                      updateQuestion(idx, { marks: Number(e.target.value || 5) })
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
