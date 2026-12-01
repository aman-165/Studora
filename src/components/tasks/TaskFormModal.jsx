import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Button, Input, Modal, Select, Textarea } from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { PRIORITY_LEVELS, TASK_STATUSES } from '@/lib/constants';
import { createTask, updateTask } from '@/services/taskService';
import { toLocalDateString } from '@/utils/dateUtils';

const TASK_TYPES = [
  'Study Topic',
  'Assignment',
  'Revision',
  'Practice Questions',
  'Mock Test',
];

export function TaskFormModal({
  isOpen,
  onClose,
  userId,
  subjects = [],
  task = null,
  onSaved,
}) {
  const toast = useToast();
  const isEditing = Boolean(task?.id);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [taskType, setTaskType] = useState('Study Topic');
  const [dueDate, setDueDate] = useState(toLocalDateString(new Date()));
  const [priority, setPriority] = useState('Medium');
  const [status, setStatus] = useState('To Do');
  const [duration, setDuration] = useState('30');
  const [error, setError] = useState('');
  const [durationError, setDurationError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (task) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setSubjectId(task.subject_id || '');
      setTopicId(task.topic_id || '');
      setTaskType(task.task_type || 'Study Topic');
      setDueDate(task.due_date || '');
      setPriority(task.priority || 'Medium');
      setStatus(task.status || 'To Do');
      setDuration(String(task.estimated_duration ?? 30));
      setShowAdvanced(
        Boolean(task.description || task.topic_id || (task.task_type && task.task_type !== 'Study Topic'))
      );
    } else {
      setTitle('');
      setDescription('');
      setSubjectId('');
      setTopicId('');
      setTaskType('Study Topic');
      setDueDate(toLocalDateString(new Date()));
      setPriority('Medium');
      setStatus('To Do');
      setDuration('30');
      setShowAdvanced(false);
    }
    setError('');
    setDurationError('');
  }, [isOpen, task]);

  const availableTopics = useMemo(() => {
    const subject = subjects.find((s) => s.id === subjectId);
    if (!subject) return [];
    return (subject.units || []).flatMap((u) =>
      (u.topics || []).map((t) => ({
        value: t.id,
        label: `Unit ${u.unit_number}: ${t.title}`,
      }))
    );
  }, [subjects, subjectId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }
    const parsedDuration = Number(duration);
    if (!Number.isFinite(parsedDuration) || parsedDuration < 5 || parsedDuration > 600) {
      setDurationError('Enter 5–600 min.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        description,
        subject_id: subjectId || null,
        topic_id: topicId || null,
        task_type: taskType,
        due_date: dueDate || null,
        priority,
        status,
        estimated_duration: Number(duration || 30),
      };

      if (isEditing) {
        await updateTask(task.id, payload, userId);
        toast.success('Task updated', title.trim());
      } else {
        await createTask(userId, payload);
        toast.success('Task created', title.trim());
      }
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error('Save failed', err?.message || 'Could not save task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEditing ? 'Edit Task' : 'Create Study Task'}
      description="Track study topics, assignments, revisions, practice sets, and mock tests."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="task-crud-form"
            variant="accent"
            isLoading={saving}
          >
            {isEditing ? 'Save Changes' : 'Create Task'}
          </Button>
        </>
      }
    >
      <form id="task-crud-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Task Title"
          required
          placeholder="e.g. Solve Graph Algorithms Practice Sheet"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError('');
          }}
          error={error}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="Due Date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <Select
            label="Subject"
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setTopicId('');
            }}
            options={[
              { value: '', label: 'General (No subject)' },
              ...subjects.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            options={PRIORITY_LEVELS}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
        >
          {showAdvanced ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Hide extra options
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              More options (topic, type, duration, notes)
            </>
          )}
        </button>

        {showAdvanced && (
          <div className="space-y-4 rounded-xl border border-border bg-bg/50 p-3.5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Linked Topic (Optional)"
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                disabled={availableTopics.length === 0}
                options={[
                  {
                    value: '',
                    label:
                      availableTopics.length > 0
                        ? 'Select a topic (optional)'
                        : 'No topics in selected subject',
                  },
                  ...availableTopics,
                ]}
              />
              <Select
                label="Task Type"
                value={taskType}
                onChange={(e) => setTaskType(e.target.value)}
                options={TASK_TYPES}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                options={TASK_STATUSES}
              />
              <Input
                label="Est. Time (min)"
                type="number"
                min="5"
                max="600"
                value={duration}
                error={durationError}
                onChange={(e) => {
                  setDuration(e.target.value);
                  if (durationError) setDurationError('');
                }}
              />
            </div>

            <Textarea
              label="Description / Notes"
              rows={2}
              placeholder="Chapters covered, page numbers, or instructions..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        )}
      </form>
    </Modal>
  );
}
