import { supabase } from '@/lib/supabase';
import { throwServiceError } from '@/utils/errorHandler';
import { assertServiceReady, validateTaskPayload } from '@/utils/validation';

export async function fetchTasksWorkspace(userId) {
  assertServiceReady(supabase, userId);

  const [tasksRes, subjectsRes] = await Promise.all([
    supabase
      .from('tasks')
      .select(
        'id, subject_id, topic_id, title, description, task_type, due_date, priority, status, estimated_duration, completed_at, created_at'
      )
      .eq('user_id', userId)
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(1000),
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
  ]);

  if (tasksRes.error) throwServiceError(tasksRes.error, 'Failed to load tasks.');
  if (subjectsRes.error) throwServiceError(subjectsRes.error, 'Failed to load subjects.');

  return {
    tasks: tasksRes.data || [],
    subjects: subjectsRes.data || [],
  };
}

export async function createTask(userId, payload) {
  assertServiceReady(supabase, userId);
  const clean = validateTaskPayload(payload);

  const { data, error } = await supabase
    .from('tasks')
    .insert({
      user_id: userId,
      ...clean,
    })
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to create task.');
  return data;
}

export async function updateTask(taskId, payload, userId) {
  assertServiceReady(supabase, userId);
  const clean = validateTaskPayload(payload);

  const { data, error } = await supabase
    .from('tasks')
    .update(clean)
    .eq('id', taskId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to update task.');
  return data;
}

export async function toggleTaskComplete(task, userId) {
  assertServiceReady(supabase, userId);
  const nextStatus = task.status === 'Completed' ? 'To Do' : 'Completed';

  const { data, error } = await supabase
    .from('tasks')
    .update({
      status: nextStatus,
      completed_at:
        nextStatus === 'Completed' ? new Date().toISOString() : null,
    })
    .eq('id', task.id)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to update task status.');
  return data;
}

export async function deleteTask(taskId, userId) {
  assertServiceReady(supabase, userId);
  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('user_id', userId);
  if (error) throwServiceError(error, 'Failed to delete task.');
}
