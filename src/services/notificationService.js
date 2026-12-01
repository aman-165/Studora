import { supabase } from '@/lib/supabase';
import {
  buildNotifications,
  getNotificationPrefs,
} from '@/utils/notificationBuilder';

export async function fetchUserNotifications(userId) {
  if (!supabase || !userId) return [];

  const [examsRes, tasksRes, sessionsRes, subjectsRes] = await Promise.all([
    supabase
      .from('exams')
      .select('id, exam_name, exam_date')
      .eq('user_id', userId)
      .order('exam_date', { ascending: true })
      .limit(100),
    supabase
      .from('tasks')
      .select('id, title, status, due_date')
      .eq('user_id', userId)
      .neq('status', 'Completed')
      .limit(200),
    supabase
      .from('study_sessions')
      .select('id, session_date, status, completed')
      .eq('user_id', userId)
      .eq('completed', false)
      .limit(200),
    supabase
      .from('subjects')
      .select('id, is_archived, units ( id, topics ( id, status, next_revision_date ) )')
      .eq('user_id', userId)
      .limit(100),
  ]);

  if (examsRes.error) throw examsRes.error;
  if (tasksRes.error) throw tasksRes.error;
  if (sessionsRes.error) throw sessionsRes.error;
  if (subjectsRes.error) throw subjectsRes.error;

  const topics = (subjectsRes.data || [])
    .filter((s) => !s.is_archived)
    .flatMap((s) => (s.units || []).flatMap((u) => u.topics || []));

  const prefs = getNotificationPrefs(userId);

  return buildNotifications({
    exams: examsRes.data || [],
    tasks: tasksRes.data || [],
    sessions: sessionsRes.data || [],
    topics,
    prefs,
  });
}
