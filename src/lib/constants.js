export const APP_CONFIG = {
  name: 'STUDORA',
  tagline: 'Your study life, organized.',
  description:
    'Plan smarter, track your syllabus, manage study time, and stay prepared before exam day.',
};

export const ROUTES = {
  // Public Routes
  LANDING: '/',
  LOGIN: '/login',
  SIGNUP: '/signup',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',

  // Protected App Routes
  DASHBOARD: '/dashboard',
  SUBJECTS: '/subjects',
  SUBJECT_DETAILS: '/subjects/:subjectId',
  SYLLABUS: '/syllabus',
  DOCUMENTS: '/documents',
  PLANNER: '/planner',
  TASKS: '/tasks',
  EXAMS: '/exams',
  ANALYTICS: '/analytics',
  FOCUS: '/focus',
  HISTORY: '/history',
  PROFILE: '/profile',
  SETTINGS: '/settings',
};

export const PRIORITY_LEVELS = ['Critical', 'High', 'Medium', 'Low'];

export const DIFFICULTY_LEVELS = ['Easy', 'Medium', 'Hard'];

export const TOPIC_STATUSES = [
  'Not Started',
  'In Progress',
  'Completed',
  'Needs Revision',
];

export const TASK_STATUSES = ['To Do', 'In Progress', 'Completed'];

export const SESSION_STATUSES = [
  'Planned',
  'Completed',
  'Missed',
  'Rescheduled',
];
