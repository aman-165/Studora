import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Sparkles, Upload } from 'lucide-react';
import {
  Badge,
  Button,
  Modal,
  Textarea,
} from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { extractAcademicDocument } from '@/services/ai/documentExtractionService';
import { bulkImportSyllabus } from '@/services/subjectService';
import { parseBulkSyllabusInput } from '@/utils/syllabusImporter';

const SAMPLE_OUTLINE = `Unit 1: Foundations & Core Models
- Key Definitions & Terminology | Easy | 25
- Core Architecture Principles | Medium | 40
Unit 2: Applied Problem Solving
- Worked Numericals & Edge Cases | Hard | 50
- Past Exam Synthesis | Medium | 35`;

export function BulkImportSyllabusModal({
  isOpen,
  onClose,
  subjectId,
  existingUnits = [],
  nextUnitNumber = 1,
  onImported,
}) {
  const toast = useToast();
  const [rawText, setRawText] = useState('');
  const [importing, setImporting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setRawText('');
    setSubmitError('');
  }, [isOpen]);

  const parsed = useMemo(
    () =>
      rawText.trim()
        ? parseBulkSyllabusInput(rawText, { startingUnitNumber: nextUnitNumber })
        : { units: [], totalTopics: 0, errors: [] },
    [rawText, nextUnitNumber]
  );

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const extracted = await extractAcademicDocument(file);
      if (!extracted.text) {
        setSubmitError(
          'No selectable text found in this file. Try "Create Subject Using AI" for image/scanned PDFs.'
        );
        return;
      }
      setRawText(extracted.text);
      setSubmitError('');
    } catch (err) {
      setSubmitError(err?.message || 'Could not read selected file.');
    }
  };

  const handleImport = async () => {
    if (parsed.totalTopics === 0) {
      setSubmitError(parsed.errors[0] || 'Paste valid units or topics first.');
      return;
    }

    setImporting(true);
    setSubmitError('');
    try {
      const result = await bulkImportSyllabus(
        subjectId,
        parsed.units,
        existingUnits
      );
      toast.success(
        'Syllabus imported',
        `Added ${result.topicsAdded} topic${
          result.topicsAdded === 1 ? '' : 's'
        } across ${parsed.units.length} unit${parsed.units.length === 1 ? '' : 's'}.`
      );
      onImported?.();
      onClose();
    } catch (err) {
      setSubmitError(err?.message || 'Could not import syllabus.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Bulk Import Syllabus Units & Topics"
      description="Paste a syllabus outline, bulleted list, or CSV (Unit, Topic, Difficulty, Duration) to populate units in one click."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={importing}>
            Cancel
          </Button>
          <Button
            variant="accent"
            leftIcon={Upload}
            isLoading={importing}
            disabled={parsed.totalTopics === 0}
            onClick={handleImport}
          >
            Import {parsed.totalTopics} Topic
            {parsed.totalTopics === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={Sparkles}
              onClick={() => {
                setRawText(SAMPLE_OUTLINE);
                setSubmitError('');
              }}
            >
              Load Sample Outline
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-bg-subtle">
              <FileSpreadsheet className="h-3.5 w-3.5 text-accent" />
              <span>Upload PDF / DOCX / CSV / TXT</span>
              <input
                type="file"
                accept=".pdf,.docx,.pptx,.csv,.txt,.md"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <span className="text-[11px] text-text-muted">
            Supports outline headings or CSV columns
          </span>
        </div>

        {(submitError || (rawText.trim() && parsed.errors.length > 0)) && (
          <p
            role="alert"
            className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
          >
            {submitError || parsed.errors[0]}
          </p>
        )}

        <Textarea
          label="Syllabus Text or CSV"
          rows={6}
          placeholder={`Unit 1: Data Structures\n- Arrays & Linked Lists | Easy | 25\n- Trees & Heaps | Hard | 50`}
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            if (submitError) setSubmitError('');
          }}
        />

        {parsed.units.length > 0 && (
          <div className="space-y-2 rounded-xl border border-border bg-bg/50 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-primary">
                Preview ({parsed.units.length} unit
                {parsed.units.length === 1 ? '' : 's'}, {parsed.totalTopics} topics)
              </span>
              <span className="text-text-muted">
                Existing unit numbers/titles are merged automatically
              </span>
            </div>

            <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
              {parsed.units.map((u) => (
                <div
                  key={`${u.unit_number}-${u.title}`}
                  className="rounded-lg border border-border bg-surface p-2.5 text-xs"
                >
                  <p className="font-semibold text-primary">
                    Unit {u.unit_number}: {u.title}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {u.topics.map((t, idx) => (
                      <Badge key={`${t.title}-${idx}`} variant="neutral" size="sm">
                        {t.title} ({t.difficulty} · {t.estimated_duration}m)
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
