import { toLocalDateString } from '@/utils/dateUtils';

const RANK_TITLES = [
  { minLevel: 1, title: 'Starter' },
  { minLevel: 3, title: 'Consistent Scholar' },
  { minLevel: 5, title: 'Focus Sprinter' },
  { minLevel: 8, title: 'Exam Strategist' },
  { minLevel: 12, title: 'Master Scholar' },
  { minLevel: 16, title: 'Academic Champion' },
];

export const DEFAULT_DASHBOARD_WIDGETS = {
  recommendation: true,
  kpis: true,
  todaysPlan: true,
  dueRevisions: true,
  weeklyChart: true,
  examsAndSyllabus: true,
  streak: true,
  prioritySubjects: true,
};

export const DASHBOARD_WIDGET_LABELS = [
  { key: 'recommendation', label: 'What Should I Study Now?' },
  { key: 'kpis', label: 'Overview KPI Strip' },
  { key: 'todaysPlan', label: "Today's Study Plan" },
  { key: 'dueRevisions', label: 'Due Spaced Revisions' },
  { key: 'weeklyChart', label: 'Weekly Study Chart' },
  { key: 'examsAndSyllabus', label: 'Exams & Syllabus Grid' },
  { key: 'streak', label: 'Study Streak Card' },
  { key: 'prioritySubjects', label: 'Priority Subjects Card' },
];

function getWidgetStorageKey(userId) {
  return `exam-tracker-dashboard-widgets-${userId || 'guest'}`;
}

export function getDashboardWidgetPrefs(userId) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) {
    return { ...DEFAULT_DASHBOARD_WIDGETS };
  }
  try {
    const saved = JSON.parse(
      window.localStorage.getItem(getWidgetStorageKey(userId)) || 'null'
    );
    if (!saved || typeof saved !== 'object') {
      return { ...DEFAULT_DASHBOARD_WIDGETS };
    }
    return { ...DEFAULT_DASHBOARD_WIDGETS, ...saved };
  } catch {
    return { ...DEFAULT_DASHBOARD_WIDGETS };
  }
}

export function saveDashboardWidgetPrefs(userId, prefs) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) return;
  try {
    window.localStorage.setItem(
      getWidgetStorageKey(userId),
      JSON.stringify(prefs)
    );
  } catch {
    // Ignore quota errors.
  }
}

function getGamificationStorageKey(userId) {
  return `exam-tracker-gamification-enabled-${userId || 'guest'}`;
}

export function getGamificationEnabled(userId) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) {
    return true;
  }
  try {
    const raw = window.localStorage.getItem(getGamificationStorageKey(userId));
    if (raw === null) return true;
    return raw !== 'false';
  } catch {
    return true;
  }
}

export function saveGamificationEnabled(userId, enabled) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) return;
  try {
    window.localStorage.setItem(
      getGamificationStorageKey(userId),
      enabled ? 'true' : 'false'
    );
  } catch {
    // Ignore quota errors.
  }
}

/**
 * Computes progressive academic level and rank from cumulative XP.
 * Uses quadratic-ish step growth (150 + (lvl - 1) * 75 XP per level).
 */
export function calculateLevelProgress(xpPoints = 0) {
  let xp = Math.max(0, Math.round(Number(xpPoints || 0)));
  let level = 1;
  let threshold = 150;

  while (xp >= threshold) {
    xp -= threshold;
    level += 1;
    threshold = 150 + (level - 1) * 75;
  }

  let rankTitle = RANK_TITLES[0].title;
  for (const r of RANK_TITLES) {
    if (level >= r.minLevel) rankTitle = r.title;
  }

  return {
    level,
    rankTitle,
    totalXp: Math.max(0, Math.round(Number(xpPoints || 0))),
    xpIntoLevel: xp,
    xpForNextLevel: threshold,
    progressPct: Math.min(100, Math.round((xp / threshold) * 100)),
  };
}

/**
 * Generates personal weekly study challenges grounded in verified weekly metrics.
 */
export function buildWeeklyChallenges({
  weeklyStudyHours = 0,
  weeklyGoalHours = 18,
  activeDaysThisWeek = 0,
  weeklyCompletedSessions = 0,
} = {}) {
  const targetHours = Math.max(1, Number(weeklyGoalHours || 18));
  const halfGoal = Number((targetHours * 0.5).toFixed(1));

  return [
    {
      id: 'weekly-half-goal',
      title: `Log ${halfGoal}h+ This Week`,
      progressPct: Math.min(
        100,
        Math.round((Number(weeklyStudyHours || 0) / halfGoal) * 100)
      ),
      detail: `${weeklyStudyHours} / ${halfGoal} hrs`,
      completed: Number(weeklyStudyHours || 0) >= halfGoal,
    },
    {
      id: 'weekly-active-days',
      title: 'Study 5 Days This Week',
      progressPct: Math.min(100, Math.round((activeDaysThisWeek / 5) * 100)),
      detail: `${Math.min(5, activeDaysThisWeek)} / 5 days`,
      completed: activeDaysThisWeek >= 5,
    },
    {
      id: 'weekly-sessions',
      title: 'Complete 6 Focus / Study Blocks',
      progressPct: Math.min(
        100,
        Math.round((weeklyCompletedSessions / 6) * 100)
      ),
      detail: `${Math.min(6, weeklyCompletedSessions)} / 6 blocks`,
      completed: weeklyCompletedSessions >= 6,
    },
  ];
}

/**
 * Builds a Mon-Sun column matrix covering the last `weeks` weeks for an interactive Study Heatmap.
 */
export function buildStudyHeatmapWeeks(
  minutesByDate = {},
  { weeks = 12, endDate = new Date() } = {}
) {
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);
  const todayStr = toLocalDateString(end);

  // Align end column to Sunday of the current week so rows stay Mon(0)..Sun(6)
  const endDayOffset = (end.getDay() + 6) % 7; // Mon=0..Sun=6
  const currentMonday = new Date(end);
  currentMonday.setDate(end.getDate() - endDayOffset);

  const firstMonday = new Date(currentMonday);
  firstMonday.setDate(currentMonday.getDate() - (weeks - 1) * 7);

  const columns = [];
  let totalMinutes = 0;
  let activeDays = 0;

  for (let w = 0; w < weeks; w += 1) {
    const colStart = new Date(firstMonday);
    colStart.setDate(firstMonday.getDate() + w * 7);
    const monthLabel =
      colStart.getDate() <= 7 || w === 0
        ? colStart.toLocaleDateString('en-US', { month: 'short' })
        : '';

    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const cellDate = new Date(colStart);
      cellDate.setDate(colStart.getDate() + d);
      const dateStr = toLocalDateString(cellDate);
      const isFuture = dateStr > todayStr;
      const mins = isFuture ? 0 : Number(minutesByDate[dateStr] || 0);

      if (!isFuture && mins > 0) {
        totalMinutes += mins;
        activeDays += 1;
      }

      let level = 0;
      if (mins > 0 && mins < 30) level = 1;
      else if (mins >= 30 && mins < 75) level = 2;
      else if (mins >= 75 && mins < 135) level = 3;
      else if (mins >= 135) level = 4;

      days.push({
        dateStr,
        label: cellDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        minutes: mins,
        level,
        isFuture,
      });
    }

    columns.push({
      weekKey: toLocalDateString(colStart),
      monthLabel,
      days,
    });
  }

  return {
    columns,
    totalMinutes,
    activeDays,
  };
}
