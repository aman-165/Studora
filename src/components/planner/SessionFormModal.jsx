import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, Input, Modal, Select, Textarea } from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { PRIORITY_LEVELS, SESSION_STATUSES } from '@/lib/constants';
import {
  createStudySession,
  updateStudySession,
} from '@/services/plannerService';
import { toLocalDateString } from '@/utils/dateUtils';
import { detectSessionTimeConflicts } from '@/utils/plannerConflicts';

const SESSION_TYPES = ['Study', 'Pomodoro', 'Revision', 'Practice'];

export function SessionFormModal({
  isOpen,
  onClose,
  userId,
  subjects = [],
  existingSessions = [],
  session = null,
  defaultDate,
  onSaved,
}) {
  const toast = useToast();
  const isEditing = Boolean(session?.id);

  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [sessionDate, setSessionDate] = useState(
    defaultDate || toLocalDateString(new Date())
  );
  const [startTime, setStartTime] = useState('18:00');
  const [duration, setDuration] = useState('45');
  const [priority, setPriority] = useState('Medium');
  const [sessionType, setSessionType] = useState('Study');
  const [status, setStatus] = useState('Planned');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (session) {
      setSubjectId(session.subject_id || '');
      setTopicId(session.topic_id || '');
      setSessionDate(session.session_date || toLocalDateString(new Date()));
      setStartTime(session.start_time ? session.start_time.slice(0, 5) : '');
      setDuration(String(session.duration ?? 45));
      setPriority(session.priority || 'Medium');
      setSessionType(session.session_type || 'Study');
      setStatus(session.status || 'Planned');
      setNotes(session.notes || '');
    } else {
      setSubjectId(subjects[0]?.id || '');
      setTopicId('');
      setSessionDate(defaultDate || toLocalDateString(new Date()));
      setStartTime('18:00');
      setDuration('45');
      setPriority('Medium');
      setSessionType('Study');
      setStatus('Planned');
      setNotes('');
    }
    setError('');
  }, [isOpen, session, defaultDate, subjects]);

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
    if (!sessionDate) {
      setError('Please select a session date.');
      return;
    }
    const parsedDuration = Number(duration);
    if (!Number.isFinite(parsedDuration) || parsedDuration < 5 || parsedDuration > 600) {
      setError('Duration must be between 5 and 600 minutes.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        subject_id: subjectId || null,
        topic_id: topicId || null,
        session_date: sessionDate,
        start_time: startTime || null,
        duration: Number(duration || 45),
        priority,
        session_type: sessionType,
        status,
        notes,
      };

      if (isEditing) {
        await updateStudySession(session.id, payload, userId);
        toast.success('Session updated', 'Study planner updated.');
      } else {
        await createStudySession(userId, payload);
        toast.success('Session scheduled', `Planned for ${sessionDate}.`);
      }

      onSaved?.();
      onClose();
    } catch (err) {
      toast.error('Save failed', err?.message || 'Could not save study session.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEditing ? 'Edit Study Session' : 'Schedule Study Session'}
      description="Bind a time block to a specific subject and syllabus topic."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="planner-session-form"
            variant="accent"
            isLoading={saving}
          >
            {isEditing ? 'Save Changes' : 'Schedule Session'}
          </Button>
        </>
      }
    >
      <form id="planner-session-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
          >
            {error}
          </p>
        )}

        {(() => {
          const conflicts = detectSessionTimeConflicts(existingSessions, {
            id: session?.id,
            session_date: sessionDate,
            start_time: startTime,
            duration: Number(duration || 45),
          });
          if (conflicts.length === 0) return null;
          const first = conflicts[0];
          const conflictSubject =
            subjects.find((s) => s.id === first.subject_id)?.name || 'Study Session';
          return (
            <div className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-soft/40 px-3 py-2 text-xs text-primary">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
              <span>
                Time overlap warning: collides with <strong>{conflictSubject}</strong> at{' '}
                {String(first.start_time).slice(0, 5)} ({first.duration}m).
              </span>
            </div>
          );
        })()}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Subject"
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setTopicId('');
            }}
            options={[
              { value: '', label: 'General Study' },
              ...subjects.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />

          <Select
            label="Topic (Optional)"
            value={topicId}
            onChange={(e) => setTopicId(e.target.value)}
            disabled={availableTopics.length === 0}
            options={[
              {
                value: '',
                label:
                  availableTopics.length > 0
                    ? 'Select a topic (optional)'
                    : 'No topics available',
              },
              ...availableTopics,
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="Date"
            type="date"
            required
            value={sessionDate}
            onChange={(e) => setSessionDate(e.target.value)}
          />
          <Input
            label="Start Time"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
          <Input
            label="Duration (min)"
            type="number"
            min="10"
            max="360"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            label="Session Type"
            value={sessionType}
            onChange={(e) => setSessionType(e.target.value)}
            options={SESSION_TYPES}
          />
          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            options={PRIORITY_LEVELS}
          />
          <Select
            label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={SESSION_STATUSES}
          />
        </div>

        <Textarea
          label="Session Notes"
          rows={2}
          placeholder="Goals for this study block..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}
