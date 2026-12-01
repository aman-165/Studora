import { useEffect, useState } from 'react';
import { Button, Input, Modal } from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { rescheduleStudySession } from '@/services/plannerService';
import { toLocalDateString } from '@/utils/dateUtils';

export function RescheduleModal({ isOpen, onClose, session, onRescheduled }) {
  const { user } = useAuth();
  const toast = useToast();
  const [date, setDate] = useState(toLocalDateString(new Date()));
  const [time, setTime] = useState('18:00');
  const [dateError, setDateError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDate(toLocalDateString(new Date()));
    setTime(session?.start_time ? session.start_time.slice(0, 5) : '18:00');
    setDateError('');
  }, [isOpen, session]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const todayStr = toLocalDateString(new Date());
    if (!date) {
      setDateError('Please select a new date.');
      return;
    }
    if (date < todayStr) {
      setDateError('Pick today or an upcoming date to reschedule.');
      return;
    }
    if (!session?.id) return;
    setSaving(true);
    try {
      await rescheduleStudySession(
        session.id,
        {
          session_date: date,
          start_time: time || null,
        },
        user?.id
      );
      toast.success(
        'Session rescheduled',
        `Moved to ${date}${time ? ` at ${time}` : ''}.`
      );
      onRescheduled?.();
      onClose();
    } catch (err) {
      toast.error(
        'Reschedule failed',
        err?.message || 'Could not reschedule session.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      title="Reschedule Study Session"
      description="Pick a new date and start time to recover this study block."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="reschedule-session-form"
            variant="accent"
            isLoading={saving}
          >
            Confirm Reschedule
          </Button>
        </>
      }
    >
      <form id="reschedule-session-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="New Date"
          type="date"
          required
          min={toLocalDateString(new Date())}
          value={date}
          error={dateError}
          onChange={(e) => {
            setDate(e.target.value);
            if (dateError) setDateError('');
          }}
        />
        <Input
          label="Start Time"
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </form>
    </Modal>
  );
}
