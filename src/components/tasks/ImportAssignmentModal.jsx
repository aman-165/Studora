import { useEffect, useState } from 'react';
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
import { PRIORITY_LEVELS } from '@/lib/constants';
import { extractAssignmentRequirements } from '@/services/ai/semesterAndAssignmentService';
import { insertGeneratedStudyTasks } from '@/services/ai/studyTaskGenerationService';

export function ImportAssignmentModal({
  isOpen,
  onClose,
  userId,
  subjects = [],
  onImported,
}) {
  const toast = useToast();

  const [subjectId, setSubjectId] = useState('');
  const [file, setFile] = useState(null);
  const [pastedText, setPastedText] = useState('');
  const [stage, setStage] = useState('upload'); // 'upload' | 'processing' | 'preview'
  const [assignmentTitle, setAssignmentTitle] = useState('');
  const [subtasks, setSubtasks] = useState([]);
  const [extractMode, setExtractMode] = useState('local_fallback');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSubjectId(subjects[0]?.id || '');
    setFile(null);
    setPastedText('');
    setStage('upload');
    setAssignmentTitle('');
    setSubtasks([]);
    setErrorMsg('');
    setSaving(false);
  }, [isOpen, subjects]);

  const handleExtract = async () => {
    if (!file && !pastedText.trim()) {
      setErrorMsg('Upload an assignment prompt (PDF/DOCX/Image/TXT) or paste instructions.');
      return;
    }

    setStage('processing');
    setErrorMsg('');
    try {
      const res = await extractAssignmentRequirements({
        userId,
        subjectId: subjectId || null,
        file,
        pastedText,
      });

      setAssignmentTitle(res.assignmentTitle);
      setSubtasks(res.subtasks);
      setExtractMode(res.mode);
      setStage('preview');
    } catch (err) {
      setStage('upload');
      setErrorMsg(err?.message || 'Could not extract assignment requirements.');
    }
  };

  const updateSubtask = (idx, updates) => {
    setSubtasks((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...updates } : item))
    );
  };

  const selectedCount = subtasks.filter(
    (s) => s.selected !== false && s.title.trim()
  ).length;

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const rows = subtasks.map((s) => ({
        ...s,
        subject_id: subjectId || s.subject_id || null,
      }));
      const created = await insertGeneratedStudyTasks(userId, rows);
      toast.success(
        'Assignment subtasks imported',
        `Added ${created.length} task${created.length === 1 ? '' : 's'} to Tasks.`
      );
      onImported?.();
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not save assignment subtasks.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={saving ? undefined : onClose}
      size="lg"
      title="Import Assignment Brief"
      description="Extract assignment deliverables, deadlines (when specified), and actionable subtasks from PDFs, DOCX, images, or pasted instructions."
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
              disabled={!file && !pastedText.trim()}
            >
              Extract Requirements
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
              onClick={handleSave}
            >
              Create {selectedCount} Task{selectedCount === 1 ? '' : 's'}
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
          <Select
            label="Subject (Optional)"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            options={[
              { value: '', label: 'General / No specific subject' },
              ...subjects.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border-strong bg-bg/60 p-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-primary">
                Upload Assignment File (PDF, DOCX, TXT, Image)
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
                    setErrorMsg('');
                  }
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>
          </div>

          <Textarea
            label="Or Paste Assignment Prompt / Rubric"
            rows={6}
            placeholder="Assignment Title: OS Scheduler Simulation&#10;Due Date: 2026-12-08&#10;1. Implement FCFS and Round Robin queues&#10;2. Plot turnaround time comparison chart"
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
          />
        </div>
      )}

      {stage === 'processing' && (
        <div className="flex flex-col items-center gap-3 py-10">
          <LoadingSpinner size="lg" />
          <p className="text-xs text-text-secondary">
            Extracting assignment deliverables and subtasks...
          </p>
        </div>
      )}

      {stage === 'preview' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg/60 p-3 text-xs">
            <span className="font-semibold text-primary">
              {assignmentTitle || 'Extracted Assignment Subtasks'}
            </span>
            <Badge variant="accent" size="sm">
              {extractMode === 'ai' ? 'AI Extracted' : 'Local Parser'}
            </Badge>
          </div>

          <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
            {subtasks.map((st, idx) => (
              <div
                key={st.tempId}
                className="space-y-2 rounded-xl border border-border bg-surface p-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={st.selected !== false}
                    onChange={(e) =>
                      updateSubtask(idx, { selected: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-border-strong text-accent"
                  />
                  <Input
                    containerClassName="flex-1"
                    value={st.title}
                    onChange={(e) =>
                      updateSubtask(idx, { title: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSubtasks((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove subtask"
                    className="rounded p-1.5 text-text-muted hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 pl-6 sm:grid-cols-3">
                  <Select
                    aria-label="Priority"
                    options={PRIORITY_LEVELS}
                    value={st.priority}
                    onChange={(e) =>
                      updateSubtask(idx, { priority: e.target.value })
                    }
                  />
                  <Input
                    aria-label="Due Date"
                    type="date"
                    value={st.due_date || ''}
                    onChange={(e) =>
                      updateSubtask(idx, { due_date: e.target.value || null })
                    }
                  />
                  <Input
                    aria-label="Estimated Minutes"
                    type="number"
                    min="5"
                    max="240"
                    value={st.estimated_duration}
                    onChange={(e) =>
                      updateSubtask(idx, {
                        estimated_duration: Number(e.target.value || 30),
                      })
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
