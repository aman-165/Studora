import { supabase } from '@/lib/supabase';

/**
 * Fetches user-scoped subjects, exams, and open tasks for quick navigation search.
 */
export async function fetchQuickSearchData(userId) {
  if (!supabase || !userId) {
    return { subjects: [], exams: [], tasks: [], documents: [], topics: [] };
  }

  const [subjectsRes, examsRes, tasksRes, docsRes] = await Promise.all([
    supabase
      .from('subjects')
      .select('id, name, subject_code, semester, color, units ( id, topics ( id, title, status ) )')
      .eq('user_id', userId)
      .order('name', { ascending: true }),
    supabase
      .from('exams')
      .select('id, exam_name, exam_type, exam_date')
      .eq('user_id', userId)
      .order('exam_date', { ascending: true }),
    supabase
      .from('tasks')
      .select('id, title, priority, status, due_date')
      .eq('user_id', userId)
      .neq('status', 'Completed')
      .order('due_date', { ascending: true }),
    supabase
      .from('academic_documents')
      .select('id, file_name, document_kind, subject_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(80),
  ]);

  const firstError = subjectsRes.error || examsRes.error || tasksRes.error;
  if (firstError) throw firstError;

  const subjects = subjectsRes.data || [];
  const topics = subjects.flatMap((s) =>
    (s.units || []).flatMap((u) =>
      (u.topics || []).map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        subjectId: s.id,
        subjectName: s.name,
      }))
    )
  );

  return {
    subjects,
    exams: examsRes.data || [],
    tasks: tasksRes.data || [],
    documents: docsRes.error ? [] : docsRes.data || [],
    topics: topics.slice(0, 150),
  };
}
