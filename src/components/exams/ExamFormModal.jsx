import { useEffect, useState } from 'react';
import { Button, Input, Modal, Select, Textarea } from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { createExam, updateExam } from '@/services/examService';

const EXAM_TYPES = ['Quiz', 'Midterm', 'Final', 'Practical', 'Other'];

export function ExamFormModal({
  isOpen,
  onClose,
  userId,
  subjects = [],
  exam = null,
  onSaved,
}) {
  const toast = useToast();
  const isEditing = Boolean(exam?.id);

  const [examName, setExamName] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examTime, setExamTime] = useState('');
  const [examType, setExamType] = useState('Final');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (exam) {
      setExamName(exam.exam_name || '');
      setSubjectId(exam.subject_id || subjects[0]?.id || '');
      setExamDate(exam.exam_date || '');
      setExamTime(exam.exam_time ? exam.exam_time.slice(0, 5) : '');
      setExamType(exam.exam_type || 'Final');
      setNotes(exam.notes || '');
    } else {
      setExamName('');
      setSubjectId(subjects[0]?.id || '');
      setExamDate('');
      setExamTime('09:30');
      setExamType('Final');
      setNotes('');
    }
    setError('');
  }, [isOpen, exam, subjects]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const resolvedSubjectId = subjectId || subjects[0]?.id;
    if (!resolvedSubjectId) {
      setError('Add a subject first before scheduling an exam.');
      return;
    }
    if (!examName.trim() || !examDate) {
      setError('Exam name and exam date are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        subject_id: resolvedSubjectId,
        exam_name: examName,
        exam_date: examDate,
        exam_time: examTime || null,
        exam_type: examType,
        notes,
      };
      if (isEditing) {
        await updateExam(exam.id, payload, userId);
        toast.success('Exam updated', examName.trim());
      } else {
        await createExam(userId, payload);
        toast.success('Exam scheduled', examName.trim());
      }
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error('Save failed', err?.message || 'Could not save exam.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title={isEditing ? 'Edit Examination' : 'Schedule Examination'}
      description="Monitor exam countdowns alongside syllabus preparation."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="exam-crud-form"
            variant="accent"
            isLoading={saving}
            disabled={subjects.length === 0}
          >
            {isEditing ? 'Save Changes' : 'Save Exam'}
          </Button>
        </>
      }
    >
      <form id="exam-crud-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
          >
            {error}
          </p>
        )}

        <Select
          label="Subject"
          required
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          options={
            subjects.length > 0
              ? subjects.map((s) => ({ value: s.id, label: s.name }))
              : [{ value: '', label: 'No subjects available' }]
          }
        />

        <Input
          label="Exam Name"
          required
          placeholder="e.g. Midterm Assessment — Units 1 to 3"
          value={examName}
          onChange={(e) => {
            setExamName(e.target.value);
            if (error) setError('');
          }}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="Exam Date"
            type="date"
            required
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
          />
          <Input
            label="Exam Time"
            type="time"
            value={examTime}
            onChange={(e) => setExamTime(e.target.value)}
          />
          <Select
            label="Exam Type"
            value={examType}
            onChange={(e) => setExamType(e.target.value)}
            options={EXAM_TYPES}
          />
        </div>

        <Textarea
          label="Exam Notes"
          rows={2}
          placeholder="Room number, syllabus scope, or formula sheet rules..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}
