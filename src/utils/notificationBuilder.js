import { ROUTES } from '@/lib/constants';
import { getDaysRemaining, toLocalDateString } from '@/utils/dateUtils';
import { isRevisionDue } from '@/utils/revisionScheduler';

export const DEFAULT_NOTIFICATION_PREFS = {
  examAlerts: true,
  examLeadDays: 5,
  overdueTasks: true,
  dueTodayTasks: true,
  missedSessions: true,
  revisionReminders: true,
  todaySessions: true,
};

export const EXAM_LEAD_DAY_OPTIONS = [1, 3, 5, 7, 14];

const PREFS_KEY_PREFIX = 'exam-tracker-notif-prefs-';
const DISMISSED_KEY_PREFIX = 'exam-tracker-notif-dismissed-';

export function getNotificationPrefs(userId) {
  if (!userId || typeof window === 'undefined') {
    return { ...DEFAULT_NOTIFICATION_PREFS };
  }
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(`${PREFS_KEY_PREFIX}${userId}`) || 'null'
    );
    return { ...DEFAULT_NOTIFICATION_PREFS, ...(raw || {}) };
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFS };
  }
}

export function saveNotificationPrefs(userId, prefs) {
  if (!userId || typeof window === 'undefined') return;
  const merged = { ...DEFAULT_NOTIFICATION_PREFS, ...prefs };
  window.localStorage.setItem(
    `${PREFS_KEY_PREFIX}${userId}`,
    JSON.stringify(merged)
  );
  window.dispatchEvent(new Event('exam-tracker-notif-updated'));
}

export function getDismissedNotificationIds(
  userId,
  todayStr = toLocalDateString(new Date())
) {
  if (!userId || typeof window === 'undefined') return new Set();
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(`${DISMISSED_KEY_PREFIX}${userId}`) || 'null'
    );
    if (!raw || raw.date !== todayStr || !Array.isArray(raw.ids)) {
      return new Set();
    }
    return new Set(raw.ids);
  } catch {
    return new Set();
  }
}

export function persistDismissedNotificationIds(
  userId,
  ids,
  todayStr = toLocalDateString(new Date())
) {
  if (!userId || typeof window === 'undefined') return;
  window.localStorage.setItem(
    `${DISMISSED_KEY_PREFIX}${userId}`,
    JSON.stringify({ date: todayStr, ids: Array.from(ids) })
  );
}

/**
 * Pure notification builder from live academic records + user preferences.
 */
export function buildNotifications({
  exams = [],
  tasks = [],
  sessions = [],
  topics = [],
  prefs = DEFAULT_NOTIFICATION_PREFS,
  todayDate = new Date(),
} = {}) {
  const todayStr = toLocalDateString(todayDate);
  const alerts = [];

  // 1. Approaching exams (configurable lead time, default <= 5 days)
  if (prefs.examAlerts) {
    const leadDays = Math.min(30, Math.max(1, Number(prefs.examLeadDays ?? 5)));
    const urgentExams = exams
      .map((e) => ({ ...e, days: getDaysRemaining(e.exam_date) }))
      .filter((e) => e.days !== null && e.days >= 0 && e.days <= leadDays)
      .sort((a, b) => a.days - b.days);

    for (const exam of urgentExams.slice(0, 3)) {
      const when =
        exam.days === 0
          ? 'today'
          : exam.days === 1
            ? 'tomorrow'
            : `in ${exam.days} days`;
      alerts.push({
        id: `exam-${exam.id}`,
        category: 'exam',
        tone: exam.days <= 2 ? 'danger' : 'warning',
        title: `${exam.exam_name} is ${when}`,
        description: 'Review exam readiness and prioritize weak units.',
        to: ROUTES.EXAMS,
      });
    }
  }

  // 2. Overdue tasks
  if (prefs.overdueTasks) {
    const overdue = tasks.filter(
      (t) => t.status !== 'Completed' && t.due_date && t.due_date < todayStr
    );
    if (overdue.length > 0) {
      alerts.push({
        id: `overdue-tasks-${overdue.length}`,
        category: 'task',
        tone: 'danger',
        title: `${overdue.length} overdue task${overdue.length > 1 ? 's' : ''}`,
        description: overdue[0].title,
        to: ROUTES.TASKS,
      });
    }
  }

  // 2b. Tasks due today
  if (prefs.dueTodayTasks) {
    const dueToday = tasks.filter(
      (t) => t.status !== 'Completed' && t.due_date === todayStr
    );
    if (dueToday.length > 0) {
      alerts.push({
        id: `due-today-tasks-${dueToday.length}`,
        category: 'task',
        tone: 'warning',
        title: `${dueToday.length} task${dueToday.length > 1 ? 's' : ''} due today`,
        description: dueToday[0].title,
        to: ROUTES.TASKS,
      });
    }
  }

  // 3. Missed or past-due uncompleted sessions
  if (prefs.missedSessions) {
    const missed = sessions.filter(
      (s) =>
        !s.completed &&
        s.status !== 'Completed' &&
        (s.status === 'Missed' || s.session_date < todayStr)
    );
    if (missed.length > 0) {
      alerts.push({
        id: `missed-sessions-${missed.length}`,
        category: 'planner',
        tone: 'warning',
        title: `${missed.length} missed study session${
          missed.length > 1 ? 's' : ''
        }`,
        description: 'Reschedule unfinished blocks in Study Planner.',
        to: ROUTES.PLANNER,
      });
    }
  }

  // 4. Topics due for spaced revision
  if (prefs.revisionReminders) {
    const dueRevisions = topics.filter((t) => isRevisionDue(t, todayStr));
    if (dueRevisions.length > 0) {
      alerts.push({
        id: `revisions-due-${dueRevisions.length}`,
        category: 'revision',
        tone: 'accent',
        title: `${dueRevisions.length} topic${
          dueRevisions.length > 1 ? 's' : ''
        } due for revision`,
        description: 'Complete spaced recall to lock in retention.',
        to: ROUTES.SYLLABUS,
      });
    }
  }

  // 5. Today's planned study sessions
  if (prefs.todaySessions) {
    const plannedToday = sessions.filter(
      (s) =>
        s.session_date === todayStr && !s.completed && s.status !== 'Completed'
    );
    if (plannedToday.length > 0) {
      alerts.push({
        id: `today-sessions-${plannedToday.length}`,
        category: 'planner',
        tone: 'accent',
        title: `${plannedToday.length} study session${
          plannedToday.length > 1 ? 's' : ''
        } planned today`,
        description: 'Launch from Study Planner or Dashboard when ready.',
        to: ROUTES.PLANNER,
      });
    }
  }

  return alerts;
}
