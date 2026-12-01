import { useCallback, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Diff,
  FileUp,
  Minus,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Modal,
} from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { applySyllabusUpdateDiff } from '@/services/ai/academicStructureService';
import { processAndStoreAcademicInput } from '@/services/ai/documentProcessingService';
import { SUPPORTED_EXTENSIONS } from '@/services/ai/documentExtractionService';
import { analyzeSyllabusContent } from '@/services/ai/syllabusAnalysisService';
import { computeSyllabusDiff, formatDiffSummary } from '@/utils/academic/syllabusDiffEngine';

const ACCEPT_STR = SUPPORTED_EXTENSIONS.join(',');

/**
 * SyllabusUpdateModal — Stage 5: Syllabus Update Management
 *
 * Flow: Upload updated syllabus → Extract → Diff against existing subject →
 *       Preview changes → User approves/rejects per-change → Apply safely.
 *
 * NEVER silently deletes topics with study history. All removals require
 * explicit user confirmation and are non-destructive (archived, not deleted).
 */
export function SyllabusUpdateModal({
  isOpen,
  onClose,
  subject,
  userId,
  onApplied,
}) {
  const toast = useToast();
  const [step, setStep] = useState('upload'); // upload | analyzing | preview | applying | done
  const [file, setFile] = useState(null);
  const [pastedText, setPastedText] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');

  const [diff, setDiff] = useState(null);
  const [newDraft, setNewDraft] = useState(null);
  const [documentRecordId, setDocumentRecordId] = useState(null);

  // Per-change approval toggles (default: add = approved, remove = NOT approved)
  const [approvals, setApprovals] = useState({});

  const resetState = useCallback(() => {
    setStep('upload');
    setFile(null);
    setPastedText('');
    setError('');
    setProgress('');
    setDiff(null);
    setNewDraft(null);
    setDocumentRecordId(null);
    setApprovals({});
  }, []);

  const handleClose = () => {
    if (step === 'analyzing' || step === 'applying') return;
    resetState();
    onClose();
  };

  const handleAnalyze = async () => {
    if (!file && !pastedText.trim()) {
      setError('Select a file or paste updated syllabus text.');
      return;
    }
    setStep('analyzing');
    setError('');

    try {
      setProgress('Reading and extracting text from updated document...');
      const processed = await processAndStoreAcademicInput({
        userId,
        file,
        pastedText,
        documentKind: 'syllabus',
        onProgress: (_, msg) => setProgress(msg),
      });

      setDocumentRecordId(processed.documentRecordId || null);
      setProgress('Analyzing structure and comparing with existing syllabus...');
      const analysis = await analyzeSyllabusContent({
        userId,
        documentRecordId: processed.documentRecordId,
        contentHash: processed.contentHash,
        text: processed.text,
        ocrImageBase64: processed.ocrImageBase64 || '',
        ocrMimeType: processed.ocrMimeType || '',
        extractionWarnings: processed.warnings || [],
        existingSubjects: [],
        useCache: false,
        onProgress: (_, msg) => setProgress(msg),
      });

      setNewDraft(analysis);
      const computedDiff = computeSyllabusDiff(subject, analysis);
      setDiff(computedDiff);

      // Default approvals: additions = true, removals = false (conservative)
      const defaultApprovals = {};
      computedDiff.addedUnits.forEach((u, i) => {
        defaultApprovals[`add-unit-${i}`] = true;
      });
      computedDiff.removedUnits.forEach((u, i) => {
        defaultApprovals[`remove-unit-${i}`] = false;
      });
      computedDiff.topicChanges.forEach((tc, i) => {
        if (tc.changeType === 'added') defaultApprovals[`topic-${i}`] = true;
        else if (tc.changeType === 'removed') defaultApprovals[`topic-${i}`] = false;
        else if (tc.changeType === 'renamed') defaultApprovals[`topic-${i}`] = true;
        else if (tc.changeType === 'modified') defaultApprovals[`topic-${i}`] = true;
      });
      setApprovals(defaultApprovals);
      setStep('preview');
    } catch (err) {
      setError(err?.message || 'Could not analyze the updated syllabus.');
      setStep('upload');
    }
  };

  const toggleApproval = (key) => {
    setApprovals((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const approvedCount = Object.values(approvals).filter(Boolean).length;
  const totalCount = Object.keys(approvals).length;

  const handleApplyChanges = async () => {
    if (!diff || approvedCount === 0) return;
    setStep('applying');
    setError('');
    try {
      const summary = await applySyllabusUpdateDiff({
        userId,
        subject,
        diff,
        approvals,
        documentRecordId,
      });
      toast.success(
        'Syllabus updated',
        `Added ${summary.topicsAdded} topic(s), updated ${summary.topicsUpdated}, preserved ${summary.topicsArchived} archived record(s).`
      );
      onApplied?.();
      resetState();
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to apply syllabus updates.');
      setStep('preview');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        step === 'preview'
          ? `Syllabus Update Preview — ${subject?.name || 'Subject'}`
          : `Update Syllabus — ${subject?.name || 'Subject'}`
      }
      description={
        step === 'preview'
          ? formatDiffSummary(diff)
          : 'Upload an updated syllabus to compare with the current structure. No changes are applied until you approve.'
      }
      size="xl"
    >
      {/* Upload Step */}
      {step === 'upload' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-dashed border-border-strong bg-bg/60 p-5 text-center">
            <input
              type="file"
              accept={ACCEPT_STR}
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setError('');
              }}
              className="mx-auto block text-xs text-text-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-accent file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
            />
            <p className="mt-2 text-[11px] text-text-muted">
              PDF, DOCX, PPTX, TXT, or image of the updated syllabus
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-primary">
              Or Paste Updated Syllabus Text
            </label>
            <textarea
              rows={4}
              value={pastedText}
              onChange={(e) => {
                setPastedText(e.target.value);
                setError('');
              }}
              placeholder="Paste the revised unit/topic listing here..."
              className="w-full rounded-lg border border-border bg-surface p-2.5 text-xs text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          {error && (
            <p className="flex items-center gap-1.5 text-xs text-danger">
              <AlertTriangle className="h-3.5 w-3.5" />
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              variant="accent"
              size="sm"
              leftIcon={Diff}
              onClick={handleAnalyze}
            >
              Compare with Existing
            </Button>
          </div>
        </div>
      )}

      {/* Analyzing Step */}
      {step === 'analyzing' && (
        <div className="flex flex-col items-center justify-center gap-3 py-10">
          <RefreshCw className="h-6 w-6 animate-spin text-accent" />
          <p className="text-sm font-medium text-primary">{progress || 'Analyzing...'}</p>
          <p className="text-[11px] text-text-muted">
            Extracting structure and comparing against {subject?.name || 'subject'}...
          </p>
        </div>
      )}

      {/* Preview Step */}
      {step === 'preview' && diff && (
        <div className="space-y-4">
          {!diff.hasChanges ? (
            <Card className="border-success/30 bg-success-soft/30">
              <CardContent className="flex items-center gap-3 p-4">
                <CheckCircle2 className="h-5 w-5 text-success" />
                <div>
                  <p className="text-sm font-semibold text-primary">No changes detected</p>
                  <p className="text-xs text-text-secondary">
                    The uploaded syllabus matches your current structure.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Summary Badges */}
              <div className="flex flex-wrap gap-2">
                {diff.summary.addedUnits > 0 && (
                  <Badge variant="success">+{diff.summary.addedUnits} unit{diff.summary.addedUnits > 1 ? 's' : ''}</Badge>
                )}
                {diff.summary.removedUnits > 0 && (
                  <Badge variant="danger">-{diff.summary.removedUnits} unit{diff.summary.removedUnits > 1 ? 's' : ''}</Badge>
                )}
                {diff.summary.addedTopics > 0 && (
                  <Badge variant="success">+{diff.summary.addedTopics} topic{diff.summary.addedTopics > 1 ? 's' : ''}</Badge>
                )}
                {diff.summary.removedTopics > 0 && (
                  <Badge variant="danger">-{diff.summary.removedTopics} topic{diff.summary.removedTopics > 1 ? 's' : ''}</Badge>
                )}
                {diff.summary.renamedTopics > 0 && (
                  <Badge variant="warning">{diff.summary.renamedTopics} renamed</Badge>
                )}
                {diff.summary.modifiedTopics > 0 && (
                  <Badge variant="accent">{diff.summary.modifiedTopics} metadata updated</Badge>
                )}
              </div>

              {/* Added Units */}
              {diff.addedUnits.map((u, i) => (
                <ChangeRow
                  key={`add-unit-${i}`}
                  type="add"
                  label={`New Unit: ${u.title} (${(u.topics || []).length} topics)`}
                  approved={approvals[`add-unit-${i}`]}
                  onToggle={() => toggleApproval(`add-unit-${i}`)}
                />
              ))}

              {/* Removed Units */}
              {diff.removedUnits.map((u, i) => (
                <ChangeRow
                  key={`remove-unit-${i}`}
                  type="remove"
                  label={`Remove Unit: ${u.title} (${(u.topics || []).length} topics)`}
                  warning={
                    (u.topics || []).some(
                      (t) => t.status === 'Completed' || t.status === 'In Progress'
                    )
                      ? 'Contains topics with study history — progress will be preserved even if unit is archived.'
                      : ''
                  }
                  approved={approvals[`remove-unit-${i}`]}
                  onToggle={() => toggleApproval(`remove-unit-${i}`)}
                />
              ))}

              {/* Individual Topic Changes */}
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {diff.topicChanges.map((tc, i) => {
                  let label = '';
                  let type = 'add';
                  let warning = '';

                  if (tc.changeType === 'added') {
                    label = `Add topic: "${tc.incoming.title}" in ${tc.unitTitle}`;
                  } else if (tc.changeType === 'removed') {
                    type = 'remove';
                    label = `Remove topic: "${tc.existing.title}" from ${tc.unitTitle}`;
                    if (tc.hasStudyHistory) {
                      warning = 'Has study history — will be archived, not deleted.';
                    }
                  } else if (tc.changeType === 'renamed') {
                    type = 'rename';
                    label = `Rename: "${tc.existing.title}" → "${tc.incoming.title}" (${tc.similarity}% match)`;
                  } else if (tc.changeType === 'modified') {
                    type = 'modify';
                    const changeList = tc.changes.map((c) => `${c.field}: ${c.from} → ${c.to}`).join(', ');
                    label = `Update "${tc.existing?.title || tc.incoming?.title}": ${changeList}`;
                  }

                  return (
                    <ChangeRow
                      key={`topic-${i}`}
                      type={type}
                      label={label}
                      warning={warning}
                      approved={approvals[`topic-${i}`]}
                      onToggle={() => toggleApproval(`topic-${i}`)}
                    />
                  );
                })}
              </div>
            </>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between border-t border-border pt-3">
            <p className="text-xs text-text-muted">
              {approvedCount}/{totalCount} changes selected for application
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleClose}>
                Discard
              </Button>
              {diff.hasChanges && approvedCount > 0 && (
                <Button
                  variant="accent"
                  size="sm"
                  leftIcon={CheckCircle2}
                  isLoading={step === 'applying'}
                  onClick={handleApplyChanges}
                >
                  Apply {approvedCount} Change{approvedCount > 1 ? 's' : ''}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function ChangeRow({ type, label, warning, approved, onToggle }) {
  const icons = {
    add: <Plus className="h-3.5 w-3.5 text-success" />,
    remove: <Minus className="h-3.5 w-3.5 text-danger" />,
    rename: <ArrowRight className="h-3.5 w-3.5 text-warning" />,
    modify: <RefreshCw className="h-3.5 w-3.5 text-accent" />,
  };

  const bgClasses = {
    add: 'border-success/20 bg-success-soft/20',
    remove: 'border-danger/20 bg-danger-soft/20',
    rename: 'border-warning/20 bg-warning-soft/20',
    modify: 'border-accent/20 bg-accent-soft/20',
  };

  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-xs transition-colors select-none ${bgClasses[type] || 'border-border'}`}
    >
      <input
        type="checkbox"
        checked={Boolean(approved)}
        onChange={onToggle}
        className="mt-0.5 h-3.5 w-3.5 rounded border-border-strong text-accent focus:ring-accent"
      />
      <div className="flex min-w-0 flex-1 items-start gap-2">
        {icons[type]}
        <div className="min-w-0 flex-1">
          <p className="text-primary">{label}</p>
          {warning && (
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-warning">
              <AlertTriangle className="h-3 w-3" />
              {warning}
            </p>
          )}
        </div>
      </div>
    </label>
  );
}
