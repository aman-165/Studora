import { supabase } from '@/lib/supabase';
import { buildSuggestedTasksForTopics } from '@/utils/academic/taskTemplates';
import { throwServiceError } from '@/utils/errorHandler';
import { assertServiceReady, validateTaskPayload } from '@/utils/validation';

export function previewStudyTasksForUnitOrTopic({
  topics = [],
  subjectId = null,
  dueDate = null,
  includeOptionalPhases = false,
}) {
  return buildSuggestedTasksForTopics(topics, {
    subjectId,
    dueDate,
    includeOptionalPhases,
  });
}

/**
 * Persists user-reviewed & edited study tasks into public.tasks.
 */
export async function insertGeneratedStudyTasks(userId, approvedTasks = []) {
  assertServiceReady(supabase, userId);

  const selected = (approvedTasks || []).filter(
    (t) => t.selected !== false && String(t.title || '').trim()
  );

  if (selected.length === 0) {
    throw new Error('Select or add at least one task before creating.');
  }

  const rows = selected.map((task) => ({
    user_id: userId,
    ...validateTaskPayload({
      subject_id: task.subject_id || null,
      topic_id: task.topic_id || null,
      title: task.title,
      description: task.description || '',
      task_type: task.task_type || 'Study Topic',
      due_date: task.due_date || null,
      priority: task.priority || 'Medium',
      status: 'To Do',
      estimated_duration: Number(task.estimated_duration || 25),
    }),
  }));

  const { data, error } = await supabase
    .from('tasks')
    .insert(rows)
    .select('id, title, task_type, subject_id, topic_id');

  if (error) throwServiceError(error, 'Failed to create generated study tasks.');
  return data || [];
}
