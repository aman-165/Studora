import {
  DIFFICULTY_LEVELS,
  PRIORITY_LEVELS,
  SESSION_STATUSES,
  TASK_STATUSES,
  TOPIC_STATUSES,
} from '@/lib/constants';

const EXAM_TYPES = ['Quiz', 'Midterm', 'Final', 'Practical', 'Other'];
const TASK_TYPES = [
  'Study Topic',
  'Assignment',
  'Revision',
  'Practice Questions',
  'Mock Test',
];
const SESSION_TYPES = ['Study', 'Pomodoro', 'Revision', 'Practice'];
const TOPIC_TYPES = ['Theory', 'Numerical', 'Programming', 'Practical'];
const IMPORTANCE_LEVELS = ['Core', 'High Yield', 'Supporting'];
const PROVENANCE_TYPES = ['manual', 'extracted', 'inferred', 'generated'];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Ensures Supabase is initialized and optionally requires an authenticated user ID.
 */
export function assertServiceReady(
  supabaseClient,
  userId,
  { requireUser = true } = {}
) {
  if (!supabaseClient) {
    throw new Error(
      'Database connection is not configured. Check your environment settings.'
    );
  }
  if (requireUser && !userId) {
    throw new Error('You must be signed in to perform this action.');
  }
}

function cleanText(value, maxLength = 500) {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, maxLength);
}

function requireText(value, fieldLabel, maxLength = 200) {
  const cleaned = cleanText(value, maxLength);
  if (!cleaned) {
    throw new Error(`${fieldLabel} is required.`);
  }
  return cleaned;
}

function clampInt(value, fallback, min, max, fieldLabel) {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`${fieldLabel} must be a valid number.`);
  }
  const rounded = Math.round(num);
  if (rounded < min || rounded > max) {
    throw new Error(`${fieldLabel} must be between ${min} and ${max}.`);
  }
  return rounded;
}

function validateEnum(value, allowed, fallback, fieldLabel) {
  if (!value) return fallback;
  if (!allowed.includes(value)) {
    throw new Error(`Invalid ${fieldLabel}: ${value}.`);
  }
  return value;
}

function optionalDate(value, fieldLabel = 'Date') {
  if (!value) return null;
  const text = String(value).trim();
  if (!ISO_DATE_RE.test(text)) {
    throw new Error(`${fieldLabel} must use YYYY-MM-DD format.`);
  }
  return text;
}

/**
 * Sanitizes and allowlists profile update fields.
 */
export function sanitizeProfileUpdates(updates = {}) {
  if (!updates || typeof updates !== 'object') {
    throw new Error('Invalid profile update payload.');
  }

  const sanitized = {};

  if ('full_name' in updates) {
    sanitized.full_name = requireText(updates.full_name, 'Full name', 120);
  }
  if ('university' in updates) {
    sanitized.university = cleanText(updates.university, 160);
  }
  if ('course' in updates) {
    sanitized.course = cleanText(updates.course, 160);
  }
  if ('semester' in updates) {
    sanitized.semester = cleanText(updates.semester, 80);
  }
  if ('avatar_url' in updates) {
    sanitized.avatar_url = updates.avatar_url ? cleanText(updates.avatar_url, 500) : null;
  }
  if ('weekly_study_goal_hours' in updates) {
    const hours = Number(updates.weekly_study_goal_hours);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 168) {
      throw new Error('Weekly study goal must be between 1 and 168 hours.');
    }
    sanitized.weekly_study_goal_hours = Number(hours.toFixed(2));
  }
  if ('pomodoro_focus_minutes' in updates) {
    sanitized.pomodoro_focus_minutes = clampInt(
      updates.pomodoro_focus_minutes,
      25,
      1,
      180,
      'Focus duration'
    );
  }
  if ('pomodoro_short_break_minutes' in updates) {
    sanitized.pomodoro_short_break_minutes = clampInt(
      updates.pomodoro_short_break_minutes,
      5,
      1,
      60,
      'Short break duration'
    );
  }
  if ('pomodoro_long_break_minutes' in updates) {
    sanitized.pomodoro_long_break_minutes = clampInt(
      updates.pomodoro_long_break_minutes,
      15,
      1,
      90,
      'Long break duration'
    );
  }

  return sanitized;
}

export function validateSubjectPayload(payload = {}) {
  return {
    name: requireText(payload.name, 'Subject name', 140),
    subject_code: cleanText(payload.subject_code, 40),
    semester: cleanText(payload.semester, 80),
    color: cleanText(payload.color, 20) || '#2563EB',
    total_units: clampInt(payload.total_units, 0, 0, 100, 'Total units'),
    difficulty: validateEnum(
      payload.difficulty,
      DIFFICULTY_LEVELS,
      'Medium',
      'difficulty'
    ),
    confidence_level: clampInt(
      payload.confidence_level,
      3,
      1,
      5,
      'Confidence level'
    ),
    target_grade: cleanText(payload.target_grade, 40),
    notes: cleanText(payload.notes, 2000),
    exam_date: optionalDate(payload.exam_date, 'Exam date'),
  };
}

export function validateUnitPayload(payload = {}) {
  return {
    title: requireText(payload.title, 'Unit title', 160),
    unit_number: clampInt(payload.unit_number, 1, 1, 200, 'Unit number'),
  };
}

export function validateTopicPayload(payload = {}, { partial = false } = {}) {
  const out = {};

  if (!partial || 'title' in payload) {
    out.title = requireText(payload.title, 'Topic title', 180);
  }
  if (!partial || 'status' in payload) {
    out.status = validateEnum(
      payload.status,
      TOPIC_STATUSES,
      'Not Started',
      'topic status'
    );
    out.completed_at =
      out.status === 'Completed' ? payload.completed_at || new Date().toISOString() : null;
  }
  if (!partial || 'difficulty' in payload) {
    out.difficulty = validateEnum(
      payload.difficulty,
      DIFFICULTY_LEVELS,
      'Medium',
      'difficulty'
    );
  }
  if (!partial || 'notes' in payload) {
    out.notes = cleanText(payload.notes, 2000);
  }
  if (!partial || 'estimated_duration' in payload) {
    out.estimated_duration = clampInt(
      payload.estimated_duration,
      30,
      1,
      600,
      'Estimated duration'
    );
  }
  if ('confidence_rating' in payload && payload.confidence_rating !== null) {
    out.confidence_rating = clampInt(
      payload.confidence_rating,
      3,
      1,
      5,
      'Confidence rating'
    );
  }
  if ('parent_topic_id' in payload) {
    out.parent_topic_id = payload.parent_topic_id || null;
  }
  if ('description' in payload) {
    out.description = cleanText(payload.description, 1000);
  }
  if ('learning_objectives' in payload && Array.isArray(payload.learning_objectives)) {
    out.learning_objectives = payload.learning_objectives
      .map((item) => cleanText(item, 220))
      .filter(Boolean)
      .slice(0, 15);
  }
  if ('topic_type' in payload && payload.topic_type) {
    out.topic_type = validateEnum(payload.topic_type, TOPIC_TYPES, 'Theory', 'topic type');
  }
  if ('importance' in payload && payload.importance) {
    out.importance = validateEnum(
      payload.importance,
      IMPORTANCE_LEVELS,
      'Core',
      'topic importance'
    );
  }
  if ('prerequisites' in payload && Array.isArray(payload.prerequisites)) {
    out.prerequisites = payload.prerequisites
      .map((item) => cleanText(item, 140))
      .filter(Boolean)
      .slice(0, 10);
  }
  if ('provenance' in payload && payload.provenance) {
    out.provenance = validateEnum(
      payload.provenance,
      PROVENANCE_TYPES,
      'manual',
      'provenance'
    );
  }

  return out;
}

export function validateExamPayload(payload = {}) {
  if (!payload.subject_id) {
    throw new Error('Subject is required for an exam.');
  }
  const examDate = optionalDate(payload.exam_date, 'Exam date');
  if (!examDate) {
    throw new Error('Exam date is required.');
  }

  return {
    subject_id: payload.subject_id,
    exam_name: requireText(payload.exam_name, 'Exam name', 160),
    exam_date: examDate,
    exam_time: payload.exam_time ? cleanText(payload.exam_time, 20) : null,
    exam_type: validateEnum(payload.exam_type, EXAM_TYPES, 'Final', 'exam type'),
    notes: cleanText(payload.notes, 2000),
  };
}

export function validateTaskPayload(payload = {}) {
  const status = validateEnum(payload.status, TASK_STATUSES, 'To Do', 'task status');
  return {
    subject_id: payload.subject_id || null,
    topic_id: payload.topic_id || null,
    title: requireText(payload.title, 'Task title', 180),
    description: cleanText(payload.description, 2000),
    task_type: validateEnum(payload.task_type, TASK_TYPES, 'Study Topic', 'task type'),
    due_date: optionalDate(payload.due_date, 'Due date'),
    priority: validateEnum(payload.priority, PRIORITY_LEVELS, 'Medium', 'priority'),
    status,
    estimated_duration: clampInt(
      payload.estimated_duration,
      30,
      1,
      600,
      'Estimated duration'
    ),
    completed_at: status === 'Completed' ? new Date().toISOString() : null,
  };
}

export function validateSessionPayload(payload = {}, fallbackDate = null) {
  const status = validateEnum(
    payload.status,
    SESSION_STATUSES,
    'Planned',
    'session status'
  );
  return {
    subject_id: payload.subject_id || null,
    topic_id: payload.topic_id || null,
    session_date:
      optionalDate(payload.session_date, 'Session date') || fallbackDate,
    start_time: payload.start_time ? cleanText(payload.start_time, 20) : null,
    duration: clampInt(payload.duration, 45, 1, 600, 'Session duration'),
    priority: validateEnum(payload.priority, PRIORITY_LEVELS, 'Medium', 'priority'),
    session_type: validateEnum(
      payload.session_type,
      SESSION_TYPES,
      'Study',
      'session type'
    ),
    status,
    notes: cleanText(payload.notes, 2000),
    completed: status === 'Completed',
  };
}
