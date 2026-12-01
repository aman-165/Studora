import { useEffect, useState } from 'react';
import { ListChecks, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  Modal,
  Select,
} from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { PRIORITY_LEVELS } from '@/lib/constants';
import {
  insertGeneratedStudyTasks,
  previewStudyTasksForUnitOrTopic,
} from '@/services/ai/studyTaskGenerationService';

const TASK_TYPE_OPTIONS = [
  'Study Topic',
  'Assignment',
  'Revision',
  'Practice Questions',
  'Mock Test',
];

export function GenerateTopicTasksModal({
  isOpen,
  onClose,
  userId,
  subjectId,
  scopeTitle = '',
  topics = [],
  defaultDueDate = '',
  onCreated,
}) {
  const toast = useToast();

  const [dueDate, setDueDate] = useState(defaultDueDate || '');
  const [includeOptional, setIncludeOptional] = useState(false);
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setDueDate(defaultDueDate || '');
    setIncludeOptional(false);
    setErrorMsg('');
    setRows(
      previewStudyTasksForUnitOrTopic({
        topics,
        subjectId,
        dueDate: defaultDueDate || null,
        includeOptionalPhases: false,
      })
    );
  }, [isOpen, topics, subjectId, defaultDueDate]);

  const handleToggleOptional = (nextVal) => {
    setIncludeOptional(nextVal);
    setRows(
      previewStudyTasksForUnitOrTopic({
        topics,
        subjectId,
        dueDate: dueDate || null,
        includeOptionalPhases: nextVal,
      })
    );
  };

  const updateRow = (idx, updates) => {
    setRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...updates } : row))
    );
  };

  const handleAddCustomRow = () => {
    const firstTopic = topics.find((t) => !t.parent_topic_id) || topics[0];
    setRows((prev) => [
      ...prev,
      {
        tempId: `custom-task-${Date.now()}`,
        subject_id: subjectId || null,
        topic_id: firstTopic?.id || null,
        topicTitle: firstTopic?.title || scopeTitle,
        topicType: firstTopic?.topic_type || 'Theory',
        phase: 'Custom',
        title: firstTopic ? `Practice: ${firstTopic.title}` : 'Study Task',
        description: '',
        task_type: 'Study Topic',
        priority: 'Medium',
        due_date: dueDate || null,
        estimated_duration: 30,
        selected: true,
      },
    ]);
  };

  const selectedCount = rows.filter((r) => r.selected !== false && r.title.trim()).length;

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const payload = rows.map((r) => ({
        ...r,
        due_date: r.due_date || dueDate || null,
      }));
      const created = await insertGeneratedStudyTasks(userId, payload);
      toast.success(
        'Study tasks created',
        `Added ${created.length} editable task${created.length === 1 ? '' : 's'} to Tasks.`
      );
      onCreated?.(created);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not save generated tasks.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={saving ? undefined : onClose}
      size="lg"
      title={`Generate Study Tasks${scopeTitle ? ` — ${scopeTitle}` : ''}`}
      description="Tasks are tailored to each topic's type (Theory, Numerical, Programming, Practical). Edit or uncheck items before creating."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="accent"
            leftIcon={ListChecks}
            isLoading={saving}
            disabled={selectedCount === 0}
            onClick={handleSave}
          >
            Create {selectedCount} Task{selectedCount === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg border border-danger-border bg-danger-soft/50 px-3 py-2 text-xs text-danger"
          >
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-bg/60 p-3">
          <Input
            label="Default Due Date (Optional)"
            type="date"
            containerClassName="w-44"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-primary">
            <input
              type="checkbox"
              checked={includeOptional}
              onChange={(e) => handleToggleOptional(e.target.checked)}
              className="h-4 w-4 rounded border-border-strong text-accent"
            />
            <span>Include optional deep-practice / note phases</span>
          </label>

          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={Plus}
            onClick={handleAddCustomRow}
          >
            Add Task Row
          </Button>
        </div>

        {rows.length === 0 ? (
          <p className="py-6 text-center text-xs text-text-secondary">
            Add at least one parent topic before generating topic-level study tasks.
          </p>
        ) : (
          <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
            {rows.map((row, idx) => (
              <div
                key={row.tempId}
                className="space-y-2 rounded-xl border border-border bg-surface p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={row.selected !== false}
                    onChange={(e) => updateRow(idx, { selected: e.target.checked })}
                    aria-label={`Select ${row.title}`}
                    className="h-4 w-4 rounded border-border-strong text-accent"
                  />
                  <Input
                    aria-label="Task title"
                    containerClassName="flex-1 min-w-48"
                    value={row.title}
                    onChange={(e) => updateRow(idx, { title: e.target.value })}
                  />
                  <Badge variant="accent" size="sm">
                    {row.topicType} · {row.phase}
                  </Badge>
                  <button
                    type="button"
                    onClick={() =>
                      setRows((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove task row"
                    className="rounded p-1 text-text-muted hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 pl-6 sm:grid-cols-3">
                  <Select
                    aria-label="Task category"
                    options={TASK_TYPE_OPTIONS}
                    value={row.task_type}
                    onChange={(e) => updateRow(idx, { task_type: e.target.value })}
                  />
                  <Select
                    aria-label="Task priority"
                    options={PRIORITY_LEVELS}
                    value={row.priority}
                    onChange={(e) => updateRow(idx, { priority: e.target.value })}
                  />
                  <Input
                    aria-label="Estimated minutes"
                    type="number"
                    min="5"
                    max="240"
                    value={row.estimated_duration}
                    onChange={(e) =>
                      updateRow(idx, {
                        estimated_duration: Number(e.target.value || 25),
                      })
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
