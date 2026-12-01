import { supabase } from '@/lib/supabase';
import { createStudySessionsBatch } from '@/services/plannerService';
import { throwServiceError } from '@/utils/errorHandler';
import { assertServiceReady } from '@/utils/validation';

/**
 * Applies user-approved plan adaptations (rescheduling missed sessions or
 * inserting new reinforcement/catch-up blocks) only after explicit confirmation.
 */
export async function applyApprovedPlanAdaptations(userId, approvedChanges = []) {
  assertServiceReady(supabase, userId);

  const selected = (approvedChanges || []).filter((c) => c.selected !== false);
  if (selected.length === 0) {
    throw new Error('Select at least one proposed plan update to apply.');
  }

  const reschedules = selected.filter(
    (c) => c.action === 'reschedule' && c.sessionId
  );
  const insertions = selected.filter((c) => c.action === 'insert');

  if (reschedules.length > 0) {
    await Promise.all(
      reschedules.map(async (item) => {
        const { error } = await supabase
          .from('study_sessions')
          .update({
            session_date: item.toDate,
            start_time: item.startTime || null,
            status: 'Rescheduled',
            completed: false,
            updated_at: new Date().toISOString(),
          })
          .eq('id', item.sessionId)
          .eq('user_id', userId);
        if (error) throwServiceError(error, 'Failed to reschedule session.');
      })
    );
  }

  if (insertions.length > 0) {
    await createStudySessionsBatch(
      userId,
      insertions.map((item) => ({
        subject_id: item.subject_id || null,
        topic_id: item.topic_id || null,
        session_date: item.toDate,
        start_time: item.startTime || '18:00',
        duration: item.duration || 35,
        priority: item.priority || 'High',
        session_type: item.session_type || 'Revision',
        notes: item.title,
      }))
    );
  }

  return {
    rescheduledCount: reschedules.length,
    insertedCount: insertions.length,
  };
}
