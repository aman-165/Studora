import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button, Input, Modal, Select, Textarea } from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { DIFFICULTY_LEVELS } from '@/lib/constants';
import { createSubject, updateSubject } from '@/services/subjectService';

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

const CONFIDENCE_OPTIONS = [
  { value: '1', label: '1 — Very Low' },
  { value: '2', label: '2 — Low' },
  { value: '3', label: '3 — Moderate' },
  { value: '4', label: '4 — Confident' },
  { value: '5', label: '5 — Exam Ready' },
];

const INITIAL_STATE = {
  name: '',
  subject_code: '',
  semester: '',
  color: '#2563EB',
  total_units: '5',
  exam_date: '',
  difficulty: 'Medium',
  confidence_level: '3',
  target_grade: '',
  notes: '',
};

export function SubjectFormModal({
  isOpen,
  onClose,
  userId,
  subject = null,
  onSaved,
  onSwitchToAi,
}) {
  const toast = useToast();
  const isEditing = Boolean(subject?.id);

  const [form, setForm] = useState(INITIAL_STATE);
  const [nameError, setNameError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (subject) {
      setForm({
        name: subject.name || '',
        subject_code: subject.subject_code || '',
        semester: subject.semester || '',
        color: subject.color || '#2563EB',
        total_units: String(subject.total_units ?? 0),
        exam_date: subject.exam_date || '',
        difficulty: subject.difficulty || 'Medium',
        confidence_level: String(subject.confidence_level ?? 3),
        target_grade: subject.target_grade || '',
        notes: subject.notes || '',
      });
    } else {
      setForm(INITIAL_STATE);
    }
    setNameError('');
  }, [isOpen, subject]);

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field === 'name' && nameError) setNameError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setNameError('Subject name is required.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing) {
        await updateSubject(subject.id, form, userId);
        toast.success('Subject updated', `${form.name.trim()} changes saved.`);
      } else {
        await createSubject(userId, form);
        toast.success('Subject created', `${form.name.trim()} added to your semester.`);
      }
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(
        isEditing ? 'Update failed' : 'Creation failed',
        err?.message || 'Could not save subject.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEditing ? 'Edit Subject' : 'Add Subject'}
      description="Configure subject metadata, difficulty, confidence level, and target exam date."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="subject-crud-form"
            variant="accent"
            isLoading={saving}
          >
            {isEditing ? 'Save Changes' : 'Create Subject'}
          </Button>
        </>
      }
    >
      <form id="subject-crud-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        {!isEditing && onSwitchToAi && (
          <div className="flex flex-col gap-2 rounded-xl border border-accent-border bg-accent-soft/40 p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-primary">
              Have a syllabus PDF, DOCX, PPTX, image, or outline? Let AI structure units and topics automatically.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={Sparkles}
              onClick={onSwitchToAi}
              className="shrink-0"
            >
              Create Subject Using AI
            </Button>
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="Subject Name"
            required
            containerClassName="sm:col-span-2"
            placeholder="e.g. Operating Systems"
            value={form.name}
            onChange={handleChange('name')}
            error={nameError}
          />
          <Input
            label="Subject Code"
            placeholder="e.g. CS502"
            value={form.subject_code}
            onChange={handleChange('subject_code')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="Semester"
            placeholder="e.g. Semester 6"
            value={form.semester}
            onChange={handleChange('semester')}
          />
          <Input
            label="Total Units"
            type="number"
            min="0"
            max="30"
            value={form.total_units}
            onChange={handleChange('total_units')}
          />
          <Input
            label="Exam Date"
            type="date"
            value={form.exam_date}
            onChange={handleChange('exam_date')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            label="Difficulty Level"
            options={DIFFICULTY_LEVELS}
            value={form.difficulty}
            onChange={handleChange('difficulty')}
          />
          <Select
            label="Confidence Level"
            options={CONFIDENCE_OPTIONS}
            value={form.confidence_level}
            onChange={handleChange('confidence_level')}
          />
          <Input
            label="Target Grade (Optional)"
            placeholder="e.g. A+ / 90%"
            value={form.target_grade}
            onChange={handleChange('target_grade')}
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-primary sm:text-sm">
            Color Tag
          </span>
          <div className="flex flex-wrap gap-2">
            {COLOR_PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, color: hex }))}
                aria-label={`Choose color ${hex}`}
                style={{ backgroundColor: hex }}
                className={`h-7 w-7 cursor-pointer rounded-full transition-transform ${
                  form.color === hex
                    ? 'scale-110 ring-2 ring-primary ring-offset-2'
                    : 'opacity-80 hover:opacity-100'
                }`}
              />
            ))}
          </div>
        </div>

        <Textarea
          label="Personal Notes"
          rows={3}
          placeholder="Key textbooks, professor tips, or weak areas to watch..."
          value={form.notes}
          onChange={handleChange('notes')}
        />
      </form>
    </Modal>
  );
}
