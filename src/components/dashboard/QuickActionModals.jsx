import { useState } from 'react';
import { Button, Input, Modal, Select } from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { DIFFICULTY_LEVELS, PRIORITY_LEVELS } from '@/lib/constants';
import {
  createQuickExam,
  createQuickSubject,
  createQuickTask,
} from '@/services/dashboardService';
import { toLocalDateString } from '@/utils/dateUtils';

const SUBJECT_COLORS = [
  '#2563EB',
  '#0F172A',
  '#16A34A',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#0891B2',
];

export function QuickAddSubjectModal({ isOpen, onClose, userId, onCreated }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [semester, setSemester] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [examDate, setExamDate] = useState('');
  const [color, setColor] = useState(SUBJECT_COLORS[0]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setName('');
    setSubjectCode('');
    setSemester('');
    setDifficulty('Medium');
    setExamDate('');
    setColor(SUBJECT_COLORS[0]);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Subject name is required.');
      return;
    }

    setSaving(true);
    try {
      await createQuickSubject(userId, {
        name,
        subject_code: subjectCode,
        semester,
        difficulty,
        exam_date: examDate || null,
        color,
      });
      toast.success('Subject added', `${name.trim()} is ready for syllabus tracking.`);
      reset();
      onCreated?.();
      onClose();
    } catch (err) {
      toast.error('Failed to add subject', err?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add New Subject"
      description="Create a subject to track syllabus units, study sessions, and exams."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="quick-subject-form"
            variant="accent"
            isLoading={saving}
          >
            Add Subject
          </Button>
        </>
      }
    >
      <form id="quick-subject-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Subject Name"
          required
          placeholder="e.g. Machine Learning"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError('');
          }}
          error={error}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Subject Code"
            placeholder="e.g. CS601"
            value={subjectCode}
            onChange={(e) => setSubjectCode(e.target.value)}
          />
          <Input
            label="Semester"
            placeholder="e.g. Sem 6"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Difficulty Level"
            options={DIFFICULTY_LEVELS}
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
          />
          <Input
            label="Exam Date"
            type="date"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-primary sm:text-sm">
            Subject Color
          </span>
          <div className="flex flex-wrap gap-2">
            {SUBJECT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                aria-label={`Select color ${hex}`}
                style={{ backgroundColor: hex }}
                className={`h-7 w-7 cursor-pointer rounded-full transition-transform ${
                  color === hex
                    ? 'scale-110 ring-2 ring-primary ring-offset-2'
                    : 'opacity-80 hover:opacity-100'
                }`}
              />
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function QuickAddTaskModal({
  isOpen,
  onClose,
  userId,
  subjects = [],
  onCreated,
}) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [taskType, setTaskType] = useState('Study Topic');
  const [priority, setPriority] = useState('Medium');
  const [dueDate, setDueDate] = useState(toLocalDateString(new Date()));
  const [duration, setDuration] = useState('30');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }

    setSaving(true);
    try {
      await createQuickTask(userId, {
        title,
        subject_id: subjectId || null,
        task_type: taskType,
        priority,
        due_date: dueDate,
        estimated_duration: Number(duration || 30),
      });
      toast.success('Task added', `"${title.trim()}" added to your study plan.`);
      setTitle('');
      setError('');
      onCreated?.();
      onClose();
    } catch (err) {
      toast.error('Failed to add task', err?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Study Task"
      description="Schedule a focused topic, assignment, or revision item."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="quick-task-form"
            variant="accent"
            isLoading={saving}
          >
            Add Task
          </Button>
        </>
      }
    >
      <form id="quick-task-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Task Title"
          required
          placeholder="e.g. Revise Unit 3: Support Vector Machines"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError('');
          }}
          error={error}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Subject"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            options={[
              { value: '', label: 'General (No specific subject)' },
              ...subjects.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          <Select
            label="Task Type"
            value={taskType}
            onChange={(e) => setTaskType(e.target.value)}
            options={[
              'Study Topic',
              'Assignment',
              'Revision',
              'Practice Questions',
              'Mock Test',
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            options={PRIORITY_LEVELS}
          />
          <Input
            label="Due Date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <Input
            label="Duration (min)"
            type="number"
            min="5"
            max="480"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}

export function QuickAddExamModal({
  isOpen,
  onClose,
  userId,
  subjects = [],
  onCreated,
}) {
  const toast = useToast();
  const [examName, setExamName] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [examDate, setExamDate] = useState('');
  const [examType, setExamType] = useState('Final');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const chosenSubject = subjectId || subjects[0]?.id;
    if (!chosenSubject) {
      setError('Add a subject first before scheduling an exam.');
      return;
    }
    if (!examName.trim() || !examDate) {
      setError('Exam name and date are required.');
      return;
    }

    setSaving(true);
    try {
      await createQuickExam(userId, {
        subject_id: chosenSubject,
        exam_name: examName,
        exam_date: examDate,
        exam_type: examType,
      });
      toast.success('Exam scheduled', 'Countdown and priority alerts updated.');
      setExamName('');
      setExamDate('');
      setError('');
      onCreated?.();
      onClose();
    } catch (err) {
      toast.error('Failed to add exam', err?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Schedule Exam"
      description="Track exam countdowns and syllabus readiness automatically."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="quick-exam-form"
            variant="accent"
            isLoading={saving}
            disabled={subjects.length === 0}
          >
            Save Exam
          </Button>
        </>
      }
    >
      <form id="quick-exam-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
            {error}
          </p>
        )}

        <Select
          label="Subject"
          required
          value={subjectId || subjects[0]?.id || ''}
          onChange={(e) => setSubjectId(e.target.value)}
          options={
            subjects.length > 0
              ? subjects.map((s) => ({ value: s.id, label: s.name }))
              : [{ value: '', label: 'Add a subject first' }]
          }
        />

        <Input
          label="Exam Name"
          required
          placeholder="e.g. End Semester Examination"
          value={examName}
          onChange={(e) => {
            setExamName(e.target.value);
            if (error) setError('');
          }}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Exam Date"
            type="date"
            required
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
          />
          <Select
            label="Exam Type"
            value={examType}
            onChange={(e) => setExamType(e.target.value)}
            options={['Quiz', 'Midterm', 'Final', 'Practical', 'Other']}
          />
        </div>
      </form>
    </Modal>
  );
}
