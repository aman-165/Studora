import { supabase } from '@/lib/supabase';

function isMissingOptionalTableError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

async function fetchOptionalUserTable(table, userId, orderCol = 'created_at') {
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .eq('user_id', userId)
    .order(orderCol, { ascending: false });

  if (error) {
    if (isMissingOptionalTableError(error)) return [];
    throw error;
  }
  return data || [];
}

/**
 * Fetches all user-owned study records needed for full JSON backups and CSV exports.
 */
export async function fetchUserExportData(userId) {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (!userId) throw new Error('You must be signed in to export data.');

  const [
    profileRes,
    subjectsRes,
    examsRes,
    tasksRes,
    sessionsRes,
    goalsRes,
    questions,
    documents,
    materials,
    quizAttempts,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase
      .from('subjects')
      .select('*, units ( *, topics ( * ) )')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('exams')
      .select('*')
      .eq('user_id', userId)
      .order('exam_date', { ascending: true }),
    supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('due_date', { ascending: true }),
    supabase
      .from('study_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('session_date', { ascending: false }),
    supabase
      .from('study_goals')
      .select('*')
      .eq('user_id', userId)
      .order('start_date', { ascending: false }),
    fetchOptionalUserTable('topic_questions', userId, 'created_at'),
    fetchOptionalUserTable('academic_documents', userId, 'created_at'),
    fetchOptionalUserTable('topic_study_materials', userId, 'created_at'),
    fetchOptionalUserTable('quiz_attempts', userId, 'created_at'),
  ]);

  const firstError =
    profileRes.error ||
    subjectsRes.error ||
    examsRes.error ||
    tasksRes.error ||
    sessionsRes.error ||
    goalsRes.error;
  if (firstError) throw firstError;

  const subjects = subjectsRes.data || [];
  const subjectMap = {};
  for (const subject of subjects) {
    subjectMap[subject.id] = subject;
  }

  return {
    profile: profileRes.data || null,
    subjects,
    exams: examsRes.data || [],
    tasks: tasksRes.data || [],
    study_sessions: sessionsRes.data || [],
    study_goals: goalsRes.data || [],
    topic_questions: questions,
    academic_documents: documents,
    topic_study_materials: materials,
    quiz_attempts: quizAttempts,
    subjectMap,
  };
}
