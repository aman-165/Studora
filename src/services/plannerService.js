import { supabase } from '@/lib/supabase';
import { toLocalDateString } from '@/utils/dateUtils';
import { throwServiceError } from '@/utils/errorHandler';
import {
  assertServiceReady,
  validateSessionPayload,
} from '@/utils/validation';

export async function fetchPlannerWorkspace(userId) {
  assertServiceReady(supabase, userId);

  const [sessionsRes, subjectsRes, examsRes, tasksRes] = await Promise.all([
    supabase
      .from('study_sessions')
      .select(
        'id, subject_id, topic_id, session_date, start_time, duration, priority, session_type, status, notes, completed'
      )
      .eq('user_id', userId)
      .order('session_date', { ascending: true })
      .order('start_time', { ascending: true, nullsFirst: false })
      .limit(1000),
    supabase
      .from('subjects')
      .select(
        `
        id,
        name,
        color,
        difficulty,
        confidence_level,
        exam_date,
        units (
          id,
          title,
          unit_number,
          topics ( * )
        )
      `
      )
      .eq('user_id', userId)
      .order('name', { ascending: true }),
    supabase
      .from('exams')
      .select('id, subject_id, exam_name, exam_date')
      .eq('user_id', userId)
      .order('exam_date', { ascending: true }),
    supabase
      .from('tasks')
      .select(
        'id, subject_id, topic_id, title, task_type, due_date, priority, status, estimated_duration'
      )
      .eq('user_id', userId)
      .neq('status', 'Completed'),
  ]);

  if (sessionsRes.error) throwServiceError(sessionsRes.error, 'Failed to load study sessions.');
  if (subjectsRes.error) throwServiceError(subjectsRes.error, 'Failed to load subjects.');
  if (examsRes.error) throwServiceError(examsRes.error, 'Failed to load exams.');
  if (tasksRes.error) throwServiceError(tasksRes.error, 'Failed to load tasks.');

  return {
    sessions: sessionsRes.data || [],
    subjects: subjectsRes.data || [],
    exams: examsRes.data || [],
    tasks: tasksRes.data || [],
  };
}

export async function createStudySessionsBatch(userId, blocks = []) {
  assertServiceReady(supabase, userId);
  if (!blocks.length) return [];

  const today = toLocalDateString(new Date());
  const rows = blocks.map((block) => ({
    user_id: userId,
    ...validateSessionPayload(
      {
        ...block,
        duration: Math.max(10, Math.round(Number(block.duration || 35))),
        status: 'Planned',
      },
      today
    ),
  }));

  const { data, error } = await supabase
    .from('study_sessions')
    .insert(rows)
    .select();

  if (error) throwServiceError(error, 'Failed to save generated study plan.');
  return data || [];
}

export async function createStudySession(userId, payload) {
  assertServiceReady(supabase, userId);
  const clean = validateSessionPayload(payload, toLocalDateString(new Date()));

  const { data, error } = await supabase
    .from('study_sessions')
    .insert({
      user_id: userId,
      ...clean,
    })
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to create study session.');
  return data;
}

export async function updateStudySession(sessionId, payload, userId) {
  assertServiceReady(supabase, userId);
  const clean = validateSessionPayload(payload, toLocalDateString(new Date()));

  const { data, error } = await supabase
    .from('study_sessions')
    .update(clean)
    .eq('id', sessionId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to update study session.');
  return data;
}

export async function completeStudySession(
  session,
  markTopicCompleted = false,
  userId
) {
  assertServiceReady(supabase, userId);

  const { data, error } = await supabase
    .from('study_sessions')
    .update({
      status: 'Completed',
      completed: true,
    })
    .eq('id', session.id)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to complete study session.');

  if (markTopicCompleted && session.topic_id) {
    const { error: topicError } = await supabase
      .from('topics')
      .update({
        status: 'Completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', session.topic_id);

    if (topicError) throwServiceError(topicError, 'Failed to mark linked topic completed.');
  }

  return data;
}

export async function markSessionMissed(sessionId, userId) {
  assertServiceReady(supabase, userId);

  const { data, error } = await supabase
    .from('study_sessions')
    .update({
      status: 'Missed',
      completed: false,
    })
    .eq('id', sessionId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to mark session as missed.');
  return data;
}

export async function rescheduleStudySession(
  sessionId,
  { session_date, start_time },
  userId
) {
  assertServiceReady(supabase, userId);
  if (!session_date) {
    throw new Error('New session date is required.');
  }

  const { data, error } = await supabase
    .from('study_sessions')
    .update({
      session_date,
      start_time: start_time || null,
      status: 'Rescheduled',
      completed: false,
    })
    .eq('id', sessionId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to reschedule study session.');
  return data;
}

export async function deleteStudySession(sessionId, userId) {
  assertServiceReady(supabase, userId);
  const { error } = await supabase
    .from('study_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', userId);
  if (error) throwServiceError(error, 'Failed to delete study session.');
}

export async function applyRebalancedSessions(userId, proposals = []) {
  assertServiceReady(supabase, userId);
  if (!proposals.length) return [];

  const updates = await Promise.all(
    proposals.map(async (item) => {
      const { data, error } = await supabase
        .from('study_sessions')
        .update({
          session_date: item.newDate,
          start_time: item.newStartTime || null,
          status: 'Rescheduled',
          completed: false,
        })
        .eq('id', item.sessionId)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) throwServiceError(error, 'Failed to reschedule study session.');
      return data;
    })
  );

  return updates;
}
