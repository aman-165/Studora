import { useEffect, useState } from 'react';
import { Button, Input, Modal, Select, Textarea } from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { DIFFICULTY_LEVELS, TOPIC_STATUSES } from '@/lib/constants';
import {
  createTopic,
  createUnit,
  updateTopic,
  updateUnit,
} from '@/services/subjectService';
import { TOPIC_TYPES, IMPORTANCE_LEVELS } from '@/utils/academic/syllabusSchema';
import { CONFIDENCE_LABELS } from '@/utils/topicMastery';

export function UnitFormModal({
  isOpen,
  onClose,
  subjectId,
  unit = null,
  nextUnitNumber = 1,
  onSaved,
}) {
  const toast = useToast();
  const isEditing = Boolean(unit?.id);

  const [title, setTitle] = useState('');
  const [unitNumber, setUnitNumber] = useState('1');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (unit) {
      setTitle(unit.title || '');
      setUnitNumber(String(unit.unit_number ?? 1));
    } else {
      setTitle('');
      setUnitNumber(String(nextUnitNumber));
    }
    setError('');
  }, [isOpen, unit, nextUnitNumber]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Unit title is required.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing) {
        await updateUnit(unit.id, { title, unit_number: unitNumber });
        toast.success('Unit updated', title.trim());
      } else {
        await createUnit(subjectId, { title, unit_number: unitNumber });
        toast.success('Unit added', title.trim());
      }
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error('Unit save failed', err?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      title={isEditing ? 'Edit Unit' : 'Add Syllabus Unit'}
      description="Group related topics inside structured syllabus units."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="unit-crud-form"
            variant="accent"
            isLoading={saving}
          >
            {isEditing ? 'Save Unit' : 'Add Unit'}
          </Button>
        </>
      }
    >
      <form id="unit-crud-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Unit Number"
          type="number"
          min="1"
          max="50"
          value={unitNumber}
          onChange={(e) => setUnitNumber(e.target.value)}
        />
        <Input
          label="Unit Title"
          required
          placeholder="e.g. Process Scheduling & Synchronization"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError('');
          }}
          error={error}
        />
      </form>
    </Modal>
  );
}

export function TopicFormModal({
  isOpen,
  onClose,
  unitId,
  topic = null,
  parentTopic = null,
  onSaved,
}) {
  const toast = useToast();
  const isEditing = Boolean(topic?.id);
  const isSubtopic = Boolean(parentTopic?.id || topic?.parent_topic_id);

  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('Not Started');
  const [difficulty, setDifficulty] = useState('Medium');
  const [topicType, setTopicType] = useState('Theory');
  const [importance, setImportance] = useState('Core');
  const [estimatedDuration, setEstimatedDuration] = useState('30');
  const [confidenceRating, setConfidenceRating] = useState('');
  const [description, setDescription] = useState('');
  const [learningObjectivesText, setLearningObjectivesText] = useState('');
  const [prerequisitesText, setPrerequisitesText] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (topic) {
      setTitle(topic.title || '');
      setStatus(topic.status || 'Not Started');
      setDifficulty(topic.difficulty || 'Medium');
      setTopicType(topic.topic_type || 'Theory');
      setImportance(topic.importance || 'Core');
      setEstimatedDuration(String(topic.estimated_duration ?? 30));
      setConfidenceRating(
        topic.confidence_rating ? String(topic.confidence_rating) : ''
      );
      setDescription(topic.description || '');
      setLearningObjectivesText(
        Array.isArray(topic.learning_objectives)
          ? topic.learning_objectives.join('\n')
          : ''
      );
      setPrerequisitesText(
        Array.isArray(topic.prerequisites) ? topic.prerequisites.join(', ') : ''
      );
      setNotes(topic.notes || '');
    } else {
      setTitle('');
      setStatus('Not Started');
      setDifficulty(parentTopic?.difficulty || 'Medium');
      setTopicType(parentTopic?.topic_type || 'Theory');
      setImportance(isSubtopic ? 'Supporting' : 'Core');
      setEstimatedDuration(isSubtopic ? '20' : '30');
      setConfidenceRating('');
      setDescription('');
      setLearningObjectivesText('');
      setPrerequisitesText('');
      setNotes('');
    }
    setError('');
  }, [isOpen, topic, parentTopic, isSubtopic]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Topic title is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        status,
        difficulty,
        topic_type: topicType,
        importance,
        estimated_duration: Number(estimatedDuration || 30),
        description,
        learning_objectives: learningObjectivesText
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
        prerequisites: prerequisitesText
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
        notes,
      };
      if (parentTopic?.id && !isEditing) {
        payload.parent_topic_id = parentTopic.id;
      }
      if (confidenceRating) {
        payload.confidence_rating = Number(confidenceRating);
      }
      if (isEditing) {
        await updateTopic(topic.id, payload);
        toast.success(isSubtopic ? 'Subtopic updated' : 'Topic updated', title.trim());
      } else {
        await createTopic(unitId, payload);
        toast.success(isSubtopic ? 'Subtopic added' : 'Topic added', title.trim());
      }
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error('Topic save failed', err?.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={
        isEditing
          ? isSubtopic
            ? 'Edit Subtopic'
            : 'Edit Topic'
          : parentTopic
            ? `Add Subtopic under "${parentTopic.title}"`
            : 'Add Topic'
      }
      description="Track topic classification, difficulty, learning objectives, prerequisites, and notes."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="topic-crud-form"
            variant="accent"
            isLoading={saving}
          >
            {isEditing ? 'Save Changes' : isSubtopic ? 'Add Subtopic' : 'Add Topic'}
          </Button>
        </>
      }
    >
      <form id="topic-crud-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        <Input
          label={isSubtopic ? 'Subtopic Title' : 'Topic Title'}
          required
          placeholder="e.g. Deadlock Avoidance & Banker's Algorithm"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError('');
          }}
          error={error}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            label="Status"
            options={TOPIC_STATUSES}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          />
          <Select
            label="Topic Type"
            options={TOPIC_TYPES}
            value={topicType}
            onChange={(e) => setTopicType(e.target.value)}
          />
          <Select
            label="Difficulty"
            options={DIFFICULTY_LEVELS}
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
          />
          <Select
            label="Importance"
            options={IMPORTANCE_LEVELS}
            value={importance}
            onChange={(e) => setImportance(e.target.value)}
          />
          <Select
            label="Confidence Rating"
            value={confidenceRating}
            onChange={(e) => setConfidenceRating(e.target.value)}
            options={[
              { value: '', label: 'Use subject default' },
              ...Object.entries(CONFIDENCE_LABELS).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
          <Input
            label="Est. Time (min)"
            type="number"
            min="5"
            max="360"
            value={estimatedDuration}
            onChange={(e) => setEstimatedDuration(e.target.value)}
          />
        </div>

        <Input
          label="Prerequisites (Comma Separated, Optional)"
          placeholder="e.g. Process Lifecycle, Mutex Basics"
          value={prerequisitesText}
          onChange={(e) => setPrerequisitesText(e.target.value)}
        />

        <Textarea
          label="Topic Description (Optional)"
          rows={2}
          placeholder="Brief scope of concepts or algorithms covered..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <Textarea
          label="Learning Objectives (One per line, Optional)"
          rows={2}
          placeholder="Explain mutual exclusion guarantees..."
          value={learningObjectivesText}
          onChange={(e) => setLearningObjectivesText(e.target.value)}
        />

        <Textarea
          label="Personal Notes"
          rows={2}
          placeholder="Formulas, textbook pages, or questions to practice..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}
