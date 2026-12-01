import { supabase } from '@/lib/supabase';
import {
  calculateStudyStreaks,
  toLocalDateString,
} from '@/utils/dateUtils';
import { throwServiceError } from '@/utils/errorHandler';
import { assertServiceReady } from '@/utils/validation';

export async function fetchFocusWorkspace(userId) {
  assertServiceReady(supabase, userId);

  const [subjectsRes, sessionsRes] = await Promise.all([
    supabase
      .from('subjects')
      .select(
        `
        id,
        name,
        color,
        units (
          id,
          title,
          unit_number,
          topics (
            id,
            title,
            status
          )
        )
      `
      )
      .eq('user_id', userId)
      .order('name', { ascending: true }),
    supabase
      .from('study_sessions')
      .select('id, subject_id, topic_id, session_date, duration, completed, status, notes, created_at')
      .eq('user_id', userId)
      .order('session_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1000),
  ]);

  if (subjectsRes.error) throwServiceError(subjectsRes.error, 'Failed to load focus subjects.');
  if (sessionsRes.error) throwServiceError(sessionsRes.error, 'Failed to load focus sessions.');

  const sessions = sessionsRes.data || [];
  const completedSessions = sessions.filter(
    (s) => s.completed || s.status === 'Completed'
  );
  const todayStr = toLocalDateString(new Date());
  const todaysSessions = completedSessions.filter(
    (s) => s.session_date === todayStr
  );
  const todaysMinutes = todaysSessions.reduce(
    (sum, s) => sum + Number(s.duration || 0),
    0
  );
  const streaks = calculateStudyStreaks(
    completedSessions.map((s) => s.session_date)
  );

  return {
    subjects: subjectsRes.data || [],
    allCompletedSessions: completedSessions,
    todaysSessions,
    todaysMinutes,
    streaks,
  };
}

export async function saveCompletedFocusSession(userId, payload) {
  assertServiceReady(supabase, userId);
  const now = new Date();
  const startTime = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  const durationMinutes = Math.max(1, Math.min(600, Math.round(Number(payload.duration || 25))));
  const sessionDate = toLocalDateString(now);

  let savedSession = null;

  if (payload.planned_session_id) {
    const { data: updatedPlanned, error: updateError } = await supabase
      .from('study_sessions')
      .update({
        subject_id: payload.subject_id || null,
        topic_id: payload.topic_id || null,
        session_date: sessionDate,
        start_time: startTime,
        duration: durationMinutes,
        status: 'Completed',
        notes: payload.notes?.trim() || '',
        completed: true,
      })
      .eq('id', payload.planned_session_id)
      .eq('user_id', userId)
      .eq('completed', false)
      .select()
      .maybeSingle();

    if (updateError) throwServiceError(updateError, 'Failed to complete planned focus session.');
    savedSession = updatedPlanned;
  }

  if (!savedSession) {
    const { data: insertedSession, error: insertError } = await supabase
      .from('study_sessions')
      .insert({
        user_id: userId,
        subject_id: payload.subject_id || null,
        topic_id: payload.topic_id || null,
        session_date: sessionDate,
        start_time: startTime,
        duration: durationMinutes,
        priority: 'Medium',
        session_type: payload.session_type || 'Pomodoro',
        status: 'Completed',
        notes: payload.notes?.trim() || '',
        completed: true,
      })
      .select()
      .single();

    if (insertError) throwServiceError(insertError, 'Failed to save focus session.');
    savedSession = insertedSession;
  }

  if (payload.markTopicCompleted && payload.topic_id) {
    const { error: topicError } = await supabase
      .from('topics')
      .update({
        status: 'Completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', payload.topic_id);

    if (topicError) throwServiceError(topicError, 'Failed to update linked topic status.');
  }

  return savedSession;
}

export async function deleteStudyHistorySession(sessionId, userId) {
  assertServiceReady(supabase, userId);
  const { error } = await supabase
    .from('study_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', userId);
  if (error) throwServiceError(error, 'Failed to delete study session.');
}
