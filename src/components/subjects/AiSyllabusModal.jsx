import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileText,
  Merge,
  Plus,
  RefreshCw,
  ShieldCheck,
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
import { commitApprovedSyllabusStructure } from '@/services/ai/academicStructureService';
import {
  processAndStoreAcademicInput,
  updateAcademicDocumentResult,
} from '@/services/ai/documentProcessingService';
import { analyzeSyllabusContent } from '@/services/ai/syllabusAnalysisService';
import { TOPIC_TYPES } from '@/utils/academic/syllabusSchema';

const COLOR_PALETTE = [
  '#2563EB',
  '#0F172A',
  '#16A34A',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#0891B2',
  '#DB2777',
];

const SAMPLE_SYLLABUS = `Course Title: Operating Systems
Course Code: CS502
Semester: Semester 5
Credits: 4
Marks Distribution: End-Sem Exam 70%, Internal Assessment 30%

Course Outcomes:
CO1: Analyze process scheduling and synchronization mechanisms.
CO2: Evaluate memory management and file system architectures.

Unit 1: Process Management & Concurrency
- Process Lifecycle & PCB: New, Ready, Running, Waiting, Terminated
- CPU Scheduling Algorithms | Numerical | Hard | 50
- Process Synchronization: Critical Section, Semaphores, Mutex | Programming | Hard | 60

Unit 2: Deadlocks & Memory Management
- Deadlock Characterization & Banker's Algorithm | Numerical | Hard | 55
- Paging & Segmentation | Theory | Medium | 40
- Virtual Memory & Page Replacement Policies | Numerical | Medium | 45

Reference Books:
- Operating System Concepts — Silberschatz, Galvin & Gagne`;

const PROGRESS_LABELS = {
  extracting: 'Extracting text / preparing OCR...',
  analyzing: 'Structuring syllabus units, topics & metadata...',
  validating: 'Validating schema & checking duplicates...',
};

export function AiSyllabusModal({
  isOpen,
  onClose,
  userId,
  existingSubjects = [],
  onCreated,
}) {
  const toast = useToast();
  const abortRef = useRef(null);

  const [stage, setStage] = useState('upload'); // 'upload' | 'processing' | 'preview'
  const [selectedFile, setSelectedFile] = useState(null);
  const [pastedText, setPastedText] = useState('');
  const [progressStage, setProgressStage] = useState('extracting');
  const [progressMsg, setProgressMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [draft, setDraft] = useState(null);
  const [selectedColor, setSelectedColor] = useState('#2563EB');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      abortRef.current?.abort();
      return;
    }
    setStage('upload');
    setSelectedFile(null);
    setPastedText('');
    setProgressStage('extracting');
    setProgressMsg('');
    setErrorMsg('');
    setDraft(null);
    setSelectedColor('#2563EB');
    setSaving(false);
  }, [isOpen]);

  const handleCancelProcessing = () => {
    abortRef.current?.abort();
    setStage('upload');
    setErrorMsg('Syllabus processing was cancelled.');
  };

  const handleAnalyze = async () => {
    if (!selectedFile && !pastedText.trim()) {
      setErrorMsg('Upload a syllabus file (PDF, DOCX, PPTX, TXT, Image) or paste syllabus text.');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    setStage('processing');
    setErrorMsg('');
    setProgressStage('extracting');
    setProgressMsg(PROGRESS_LABELS.extracting);

    let processedDoc = null;
    try {
      processedDoc = await processAndStoreAcademicInput({
        userId,
        file: selectedFile,
        pastedText,
        documentKind: 'syllabus',
        signal: controller.signal,
        onProgress: (step, msg) => {
          setProgressStage(step);
          setProgressMsg(msg);
        },
      });

      const analyzed = await analyzeSyllabusContent({
        userId,
        documentRecordId: processedDoc.documentRecordId,
        contentHash: processedDoc.contentHash,
        text: processedDoc.text,
        ocrImageBase64: processedDoc.ocrImageBase64,
        ocrMimeType: processedDoc.ocrMimeType,
        extractionWarnings: processedDoc.warnings,
        existingSubjects,
        signal: controller.signal,
        onProgress: (step, msg) => {
          setProgressStage(step);
          setProgressMsg(msg);
        },
      });

      setDraft(analyzed);
      setStage('preview');
    } catch (err) {
      if (controller.signal.aborted) return;
      if (processedDoc?.documentRecordId) {
        await updateAcademicDocumentResult(processedDoc.documentRecordId, userId, {
          status: 'failed',
          errorMessage: err?.message || 'Syllabus analysis failed',
        });
      }
      setErrorMsg(err?.message || 'Could not process this syllabus.');
      setStage('upload');
    }
  };

  const updateSubjectField = (field, value) => {
    setDraft((prev) => ({
      ...prev,
      subject: {
        ...prev.subject,
        [field]: value,
      },
    }));
  };

  const updateUnit = (unitIdx, updates) => {
    setDraft((prev) => ({
      ...prev,
      units: prev.units.map((u, idx) => (idx === unitIdx ? { ...u, ...updates } : u)),
    }));
  };

  const handleAddUnit = () => {
    setDraft((prev) => {
      const nextNum = (prev.units[prev.units.length - 1]?.unit_number || prev.units.length) + 1;
      return {
        ...prev,
        units: [
          ...prev.units,
          {
            tempId: `unit-custom-${Date.now()}`,
            unit_number: nextNum,
            title: `Unit ${nextNum}`,
            topics: [],
          },
        ],
      };
    });
  };

  const handleDeleteUnit = (unitIdx) => {
    setDraft((prev) => ({
      ...prev,
      units: prev.units.filter((_, idx) => idx !== unitIdx),
    }));
  };

  const handleMergeUnitUp = (unitIdx) => {
    if (unitIdx <= 0) return;
    setDraft((prev) => {
      const nextUnits = [...prev.units];
      const current = nextUnits[unitIdx];
      const previous = nextUnits[unitIdx - 1];
      nextUnits[unitIdx - 1] = {
        ...previous,
        topics: [...(previous.topics || []), ...(current.topics || [])],
      };
      nextUnits.splice(unitIdx, 1);
      return { ...prev, units: nextUnits };
    });
  };

  const updateTopic = (unitIdx, topicIdx, updates) => {
    setDraft((prev) => ({
      ...prev,
      units: prev.units.map((u, idx) => {
        if (idx !== unitIdx) return u;
        return {
          ...u,
          topics: u.topics.map((t, tIdx) =>
            tIdx === topicIdx ? { ...t, ...updates } : t
          ),
        };
      }),
    }));
  };

  const handleAddTopic = (unitIdx) => {
    setDraft((prev) => ({
      ...prev,
      units: prev.units.map((u, idx) =>
        idx === unitIdx
          ? {
              ...u,
              topics: [
                ...u.topics,
                {
                  tempId: `topic-custom-${Date.now()}`,
                  title: '',
                  description: '',
                  subtopics: [],
                  learning_objectives: [],
                  topic_type: 'Theory',
                  difficulty: 'Medium',
                  estimated_minutes: 35,
                  importance: 'Core',
                  prerequisites: [],
                  provenance: 'manual',
                },
              ],
            }
          : u
      ),
    }));
  };

  const handleMoveTopic = (unitIdx, topicIdx, delta) => {
    setDraft((prev) => ({
      ...prev,
      units: prev.units.map((u, idx) => {
        if (idx !== unitIdx) return u;
        const targetIdx = topicIdx + delta;
        if (targetIdx < 0 || targetIdx >= u.topics.length) return u;
        const nextTopics = [...u.topics];
        const [item] = nextTopics.splice(topicIdx, 1);
        nextTopics.splice(targetIdx, 0, item);
        return { ...u, topics: nextTopics };
      }),
    }));
  };

  const handleDeleteTopic = (unitIdx, topicIdx) => {
    setDraft((prev) => ({
      ...prev,
      units: prev.units.map((u, idx) =>
        idx === unitIdx
          ? { ...u, topics: u.topics.filter((_, tIdx) => tIdx !== topicIdx) }
          : u
      ),
    }));
  };

  const handleApproveAndCreate = async () => {
    if (!draft?.subject?.name?.trim()) {
      setErrorMsg('Please enter the subject name before creating the structure.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      const result = await commitApprovedSyllabusStructure({
        userId,
        draft,
        color: selectedColor,
        documentRecordId: draft.documentRecordId,
      });

      toast.success(
        'AI Subject Created',
        `Created "${result.subject.name}" with ${result.unitsCreated} unit(s) and ${result.topicsCreated} topic(s).`
      );
      onCreated?.(result);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not save syllabus structure to database.');
    } finally {
      setSaving(false);
    }
  };

  const totalTopicsCount = (draft?.units || []).reduce(
    (sum, u) => sum + (u.topics?.filter((t) => t.title?.trim()).length || 0),
    0
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={saving ? undefined : onClose}
      size="xl"
      title="Create Subject Using AI"
      description="Upload PDF, DOCX, PPT/PPTX, Image, or paste your syllabus text. Review and edit everything before saving."
      footer={
        stage === 'upload' ? (
          <>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="accent"
              leftIcon={Sparkles}
              onClick={handleAnalyze}
              disabled={!selectedFile && !pastedText.trim()}
            >
              Analyze Syllabus
            </Button>
          </>
        ) : stage === 'processing' ? (
          <Button variant="outline" onClick={handleCancelProcessing}>
            Cancel Processing
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              onClick={() => setStage('upload')}
              disabled={saving}
            >
              Back to Upload
            </Button>
            <Button
              variant="accent"
              leftIcon={CheckCircle2}
              isLoading={saving}
              onClick={handleApproveAndCreate}
              disabled={!draft?.subject?.name?.trim()}
            >
              Approve &amp; Create ({draft?.units?.length || 0} Units · {totalTopicsCount} Topics)
            </Button>
          </>
        )
      }
    >
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-danger-border bg-danger-soft/50 px-3.5 py-2.5 text-xs text-danger"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{errorMsg}</span>
        </div>
      )}

      {stage === 'upload' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border-strong bg-bg/60 p-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-primary sm:text-sm">
                Upload Academic Syllabus File
              </p>
              <p className="text-[11px] text-text-secondary">
                Supports PDF, DOCX, PPTX, TXT, CSV, PNG/JPG (up to 15 MB)
              </p>
              {selectedFile && (
                <div className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">
                  <FileText className="h-3.5 w-3.5" />
                  <span>{selectedFile.name}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedFile(null)}
                    className="ml-1 underline"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={Sparkles}
                onClick={() => {
                  setSelectedFile(null);
                  setPastedText(SAMPLE_SYLLABUS);
                  setErrorMsg('');
                }}
              >
                Load Sample
              </Button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-text-inverse transition-opacity hover:opacity-90">
                <Upload className="h-3.5 w-3.5" />
                <span>Choose File</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md,.csv,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setSelectedFile(file);
                      setErrorMsg('');
                    }
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <Textarea
            label="Or Paste Syllabus Text Directly"
            rows={7}
            placeholder="Paste university syllabus units, topics, course outcomes, and exam scheme here..."
            value={pastedText}
            onChange={(e) => {
              setPastedText(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
          />

          <div className="flex items-start gap-2 rounded-lg border border-border bg-bg-subtle/50 px-3 py-2 text-[11px] text-text-secondary">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
            <span>
              Extracted fields stay grounded strictly in your uploaded document. Missing fields such as exam dates or codes are left blank for you to verify.
            </span>
          </div>
        </div>
      )}

      {stage === 'processing' && (
        <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
          <LoadingSpinner size="lg" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-primary">
              {PROGRESS_LABELS[progressStage] || 'Processing syllabus...'}
            </p>
            <p className="text-xs text-text-secondary">{progressMsg}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 text-[11px]">
            {['extracting', 'analyzing', 'validating'].map((step) => (
              <Badge
                key={step}
                variant={progressStage === step ? 'accent' : 'default'}
                size="sm"
              >
                {step}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {stage === 'preview' && draft && (
        <div className="space-y-5">
          {/* Status / Confidence Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg/60 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  draft.confidenceLabel === 'High'
                    ? 'success'
                    : draft.confidenceLabel === 'Moderate'
                      ? 'warning'
                      : 'danger'
                }
                size="sm"
              >
                Confidence: {draft.confidenceLabel} ({Math.round(draft.confidence * 100)}%)
              </Badge>
              <Badge variant="accent" size="sm">
                {draft.analysisMode === 'ai'
                  ? 'AI Structured'
                  : draft.analysisMode === 'cached'
                    ? 'Cached Analysis'
                    : 'Local Structured Parser'}
              </Badge>
              <Badge variant="primary" size="sm">
                {draft.units.length} Units · {totalTopicsCount} Topics
              </Badge>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={RefreshCw}
              onClick={handleAnalyze}
            >
              Re-analyze
            </Button>
          </div>

          {draft.warnings?.length > 0 && (
            <div className="space-y-1 rounded-xl border border-warning-border bg-warning-soft/35 p-3 text-xs text-primary">
              {draft.warnings.map((w, idx) => (
                <p key={idx} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}

          {/* Subject Metadata Editor */}
          <div className="space-y-3 rounded-xl border border-border bg-surface p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
              Subject Details (Editable)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                label="Subject Name"
                required
                containerClassName="sm:col-span-2"
                placeholder="Enter subject title..."
                value={draft.subject.name}
                onChange={(e) => updateSubjectField('name', e.target.value)}
              />
              <Input
                label="Subject Code"
                placeholder="Not found — optional"
                value={draft.subject.code}
                onChange={(e) => updateSubjectField('code', e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                label="Semester"
                placeholder="e.g. Semester 5"
                value={draft.subject.semester}
                onChange={(e) => updateSubjectField('semester', e.target.value)}
              />
              <Input
                label="Credits (Optional)"
                type="number"
                step="0.5"
                placeholder="Optional"
                value={draft.subject.credits ?? ''}
                onChange={(e) =>
                  updateSubjectField(
                    'credits',
                    e.target.value === '' ? null : Number(e.target.value)
                  )
                }
              />
              <Input
                label="Exam Date (Optional)"
                type="date"
                value={draft.subject.exam_date || ''}
                onChange={(e) => updateSubjectField('exam_date', e.target.value || null)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-medium text-text-secondary">Color:</span>
              {COLOR_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setSelectedColor(hex)}
                  aria-label={`Select color ${hex}`}
                  style={{ backgroundColor: hex }}
                  className={`h-5 w-5 cursor-pointer rounded-full ${
                    selectedColor === hex ? 'ring-2 ring-primary ring-offset-1' : 'opacity-75'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Extracted Units & Topics Hierarchy Editor */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                Extracted Units &amp; Topics
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={Plus}
                onClick={handleAddUnit}
              >
                Add Unit
              </Button>
            </div>

            {draft.units.map((unit, uIdx) => (
              <div
                key={unit.tempId}
                className="space-y-3 rounded-xl border border-border bg-surface p-3.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    aria-label={`Unit ${uIdx + 1} number`}
                    type="number"
                    min="1"
                    containerClassName="w-20"
                    value={unit.unit_number}
                    onChange={(e) =>
                      updateUnit(uIdx, { unit_number: Number(e.target.value || 1) })
                    }
                  />
                  <Input
                    aria-label={`Unit ${uIdx + 1} title`}
                    containerClassName="flex-1 min-w-44"
                    value={unit.title}
                    onChange={(e) => updateUnit(uIdx, { title: e.target.value })}
                  />
                  {uIdx > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      leftIcon={Merge}
                      onClick={() => handleMergeUnitUp(uIdx)}
                      title="Merge this unit into previous unit"
                    >
                      Merge Up
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleAddTopic(uIdx)}
                    leftIcon={Plus}
                  >
                    Topic
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDeleteUnit(uIdx)}
                    aria-label={`Delete unit ${unit.title}`}
                    className="rounded-md p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  {(unit.topics || []).map((topic, tIdx) => (
                    <div
                      key={topic.tempId}
                      className="rounded-lg border border-border bg-bg/60 p-2.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          aria-label="Topic title"
                          placeholder="Topic title..."
                          containerClassName="flex-1 min-w-48"
                          value={topic.title}
                          onChange={(e) =>
                            updateTopic(uIdx, tIdx, { title: e.target.value })
                          }
                        />
                        <Select
                          aria-label="Topic type"
                          containerClassName="w-32"
                          value={topic.topic_type}
                          options={TOPIC_TYPES}
                          onChange={(e) =>
                            updateTopic(uIdx, tIdx, { topic_type: e.target.value })
                          }
                        />
                        <Select
                          aria-label="Topic difficulty"
                          containerClassName="w-28"
                          value={topic.difficulty}
                          options={DIFFICULTY_LEVELS}
                          onChange={(e) =>
                            updateTopic(uIdx, tIdx, { difficulty: e.target.value })
                          }
                        />
                        <Input
                          aria-label="Estimated minutes"
                          type="number"
                          min="5"
                          max="360"
                          containerClassName="w-20"
                          value={topic.estimated_minutes}
                          onChange={(e) =>
                            updateTopic(uIdx, tIdx, {
                              estimated_minutes: Number(e.target.value || 30),
                            })
                          }
                        />
                        <Badge variant="default" size="sm">
                          {topic.provenance}
                        </Badge>
                        <button
                          type="button"
                          onClick={() => handleMoveTopic(uIdx, tIdx, -1)}
                          disabled={tIdx === 0}
                          aria-label="Move topic up"
                          className="rounded p-1 text-text-muted hover:text-primary disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveTopic(uIdx, tIdx, 1)}
                          disabled={tIdx === unit.topics.length - 1}
                          aria-label="Move topic down"
                          className="rounded p-1 text-text-muted hover:text-primary disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTopic(uIdx, tIdx)}
                          aria-label="Delete topic"
                          className="rounded p-1 text-text-muted hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <Input
                        placeholder="Subtopics (comma separated, optional)"
                        value={(topic.subtopics || []).join(', ')}
                        onChange={(e) =>
                          updateTopic(uIdx, tIdx, {
                            subtopics: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Course Outcomes / References / Exam Scheme Summary */}
          {(draft.course_outcomes?.length > 0 ||
            draft.practical_work?.length > 0 ||
            draft.reference_materials?.length > 0 ||
            draft.exam_info?.marks_distribution) && (
            <div className="rounded-xl border border-border bg-bg/50 p-3.5 text-xs space-y-2">
              <p className="font-semibold text-primary">
                Additional Extracted Syllabus Metadata
              </p>
              {draft.exam_info?.marks_distribution && (
                <p className="text-text-secondary">
                  <strong>Marks Distribution:</strong> {draft.exam_info.marks_distribution}
                </p>
              )}
              {draft.course_outcomes?.length > 0 && (
                <p className="text-text-secondary">
                  <strong>Course Outcomes:</strong> {draft.course_outcomes.length} item(s) saved to subject metadata
                </p>
              )}
              {draft.practical_work?.length > 0 && (
                <p className="text-text-secondary">
                  <strong>Practical Work:</strong> {draft.practical_work.length} item(s)
                </p>
              )}
              {draft.reference_materials?.length > 0 && (
                <p className="text-text-secondary">
                  <strong>Reference Materials:</strong> {draft.reference_materials.length} source(s)
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
