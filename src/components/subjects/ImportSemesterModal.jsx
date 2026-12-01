import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Layers,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  LoadingSpinner,
  Modal,
  Textarea,
} from '@/components/common';
import { useToast } from '@/hooks/useToast';
import {
  analyzeSemesterDocument,
  commitApprovedSemester,
} from '@/services/ai/semesterAndAssignmentService';

const SAMPLE_SEMESTER = `Semester: Semester 5

Course Title: Operating Systems
Course Code: CS502
Unit 1: Process Scheduling
- CPU Scheduling Algorithms | Numerical | Hard | 50
- Semaphores & Synchronization | Programming | Hard | 45
Unit 2: Virtual Memory
- Paging & Segmentation | Theory | Medium | 40

Course Title: Computer Networks
Course Code: CS504
Unit 1: Physical & Data Link Layer
- OSI Reference Model | Theory | Easy | 30
- Sliding Window Protocols | Numerical | Medium | 45`;

export function ImportSemesterModal({
  isOpen,
  onClose,
  userId,
  existingSubjects = [],
  onImported,
}) {
  const toast = useToast();

  const [stage, setStage] = useState('upload'); // 'upload' | 'processing' | 'preview'
  const [file, setFile] = useState(null);
  const [pastedText, setPastedText] = useState('');
  const [semesterDraft, setSemesterDraft] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStage('upload');
    setFile(null);
    setPastedText('');
    setSemesterDraft(null);
    setErrorMsg('');
    setSaving(false);
  }, [isOpen]);

  const handleAnalyzeSemester = async () => {
    if (!file && !pastedText.trim()) {
      setErrorMsg('Upload a complete semester syllabus file or paste syllabus text.');
      return;
    }

    setStage('processing');
    setErrorMsg('');
    try {
      const res = await analyzeSemesterDocument({
        userId,
        file,
        pastedText,
        existingSubjects,
      });

      if (!res.subjects.length) {
        setStage('upload');
        setErrorMsg('No subjects could be detected in this document.');
        return;
      }

      setSemesterDraft(res);
      setStage('preview');
    } catch (err) {
      setStage('upload');
      setErrorMsg(err?.message || 'Failed to analyze semester syllabus.');
    }
  };

  const updateDetectedSubject = (idx, updates) => {
    setSemesterDraft((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s, i) => (i === idx ? { ...s, ...updates } : s)),
    }));
  };

  const updateSubjectMeta = (idx, field, val) => {
    setSemesterDraft((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s, i) =>
        i === idx ? { ...s, subject: { ...s.subject, [field]: val } } : s
      ),
    }));
  };

  const selectedCount = (semesterDraft?.subjects || []).filter(
    (s) => s.included !== false && s.subject?.name?.trim()
  ).length;

  const handleApproveSemester = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const result = await commitApprovedSemester({
        userId,
        subjects: semesterDraft.subjects,
        documentRecordId: semesterDraft.documentRecordId,
      });
      toast.success(
        'Semester imported',
        `Created ${result.subjectsCreated} subject(s), ${result.unitsCreated} unit(s), and ${result.topicsCreated} topic(s).`
      );
      onImported?.(result);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not create semester subjects.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={saving ? undefined : onClose}
      size="xl"
      title="Import Complete Semester Syllabus"
      description="Upload one semester handbook or curriculum file. Subjects, boundaries, units, and topics are detected and checked for duplicates before saving."
      footer={
        stage === 'upload' ? (
          <>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="accent"
              leftIcon={Sparkles}
              onClick={handleAnalyzeSemester}
              disabled={!file && !pastedText.trim()}
            >
              Detect Subjects &amp; Units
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
              onClick={handleApproveSemester}
            >
              Create {selectedCount} Subject{selectedCount === 1 ? '' : 's'}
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
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border-strong bg-bg/60 p-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-primary">
                Upload Multi-Subject Semester Document (PDF, DOCX, PPTX, TXT)
              </p>
              {file && (
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-accent">
                  <FileText className="h-3.5 w-3.5" />
                  {file.name}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={Sparkles}
                onClick={() => {
                  setFile(null);
                  setPastedText(SAMPLE_SEMESTER);
                  setErrorMsg('');
                }}
              >
                Load Sample Semester
              </Button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-text-inverse">
                <Upload className="h-3.5 w-3.5" />
                <span>Choose File</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.pptx,.txt,.md"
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
          </div>

          <Textarea
            label="Or Paste Combined Semester Syllabus"
            rows={7}
            placeholder="Paste multiple subjects with Course Title / Unit blocks..."
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
          />
        </div>
      )}

      {stage === 'processing' && (
        <div className="flex flex-col items-center gap-3 py-10">
          <LoadingSpinner size="lg" />
          <p className="text-xs text-text-secondary">
            Detecting subject boundaries, units, topics, and duplicates...
          </p>
        </div>
      )}

      {stage === 'preview' && semesterDraft && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg/60 p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary" size="sm">
                <Layers className="mr-1 inline h-3 w-3" />
                {semesterDraft.subjects.length} Subject(s) Detected
              </Badge>
              <Badge variant="accent" size="sm">
                {semesterDraft.mode === 'ai' ? 'AI Structured' : 'Local Multi-Subject Parser'}
              </Badge>
            </div>
            <span className="text-text-secondary">
              {selectedCount} selected for creation
            </span>
          </div>

          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            {semesterDraft.subjects.map((item, idx) => (
              <div
                key={item.tempId}
                className="space-y-3 rounded-xl border border-border bg-surface p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-primary">
                    <input
                      type="checkbox"
                      checked={item.included !== false}
                      onChange={(e) =>
                        updateDetectedSubject(idx, { included: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-border-strong text-accent"
                    />
                    <span>Include Subject #{idx + 1}</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.duplicateMatch && (
                      <Badge variant="warning" size="sm">
                        Duplicate of "{item.duplicateMatch.name}"
                      </Badge>
                    )}
                    <Badge variant="accent" size="sm">
                      {item.units.length} Units · {item.stats?.totalTopics || 0} Topics
                    </Badge>
                    <Badge variant="neutral" size="sm">
                      {Math.round((item.confidence || 0) * 100)}% conf
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <Input
                    label="Subject Name"
                    value={item.subject.name}
                    onChange={(e) => updateSubjectMeta(idx, 'name', e.target.value)}
                  />
                  <Input
                    label="Subject Code"
                    placeholder="Optional"
                    value={item.subject.code}
                    onChange={(e) => updateSubjectMeta(idx, 'code', e.target.value)}
                  />
                  <Input
                    label="Semester"
                    placeholder="Optional"
                    value={item.subject.semester}
                    onChange={(e) => updateSubjectMeta(idx, 'semester', e.target.value)}
                  />
                </div>

                {item.units.length > 0 && (
                  <div className="space-y-1 rounded-lg border border-border/70 bg-bg/50 p-2.5 text-[11px] text-text-secondary">
                    {item.units.slice(0, 5).map((u) => (
                      <p key={u.tempId} className="truncate">
                        <strong>Unit {u.unit_number}:</strong> {u.title} ({u.topics.length} topics)
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
