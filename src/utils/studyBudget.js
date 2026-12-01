import {
  getDaysRemaining,
  parseLocalDate,
  toLocalDateString,
} from '@/utils/dateUtils';

const PRIORITY_WEIGHT = {
  Critical: 40,
  High: 28,
  Medium: 16,
  Low: 6,
};

function getBudgetStorageKey(userId) {
  return `exam-tracker-study-budget-${userId || 'guest'}`;
}

export function getDefaultStudyBudget(weeklyGoalHours = 18) {
  const avgMins = Math.round(((Number(weeklyGoalHours) || 18) / 7) * 60);
  const weekdayMinutes = Math.max(45, Math.min(360, Math.round((avgMins * 0.9) / 15) * 15));
  const weekendMinutes = Math.max(60, Math.min(480, Math.round((avgMins * 1.25) / 15) * 15));
  return {
    weekdayMinutes,
    weekendMinutes,
    preferredStartTime: '18:00',
    weekendStartTime: '10:00',
    maxDailyMinutes: Math.max(240, weekendMinutes + 60),
  };
}

export function getStudyBudgetPrefs(userId, weeklyGoalHours = 18) {
  const defaults = getDefaultStudyBudget(weeklyGoalHours);
  if (typeof window === 'undefined' || !window.localStorage || !userId) {
    return defaults;
  }
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(getBudgetStorageKey(userId)) || 'null'
    );
    if (!raw || typeof raw !== 'object') return defaults;
    return {
      weekdayMinutes: Math.max(30, Math.min(600, Number(raw.weekdayMinutes) || defaults.weekdayMinutes)),
      weekendMinutes: Math.max(30, Math.min(600, Number(raw.weekendMinutes) || defaults.weekendMinutes)),
      preferredStartTime: raw.preferredStartTime || defaults.preferredStartTime,
      weekendStartTime: raw.weekendStartTime || defaults.weekendStartTime,
      maxDailyMinutes: Math.max(60, Math.min(720, Number(raw.maxDailyMinutes) || defaults.maxDailyMinutes)),
    };
  } catch {
    return defaults;
  }
}

export function saveStudyBudgetPrefs(userId, prefs) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) return;
  try {
    window.localStorage.setItem(
      getBudgetStorageKey(userId),
      JSON.stringify(prefs)
    );
  } catch {
    // Ignore storage quota errors.
  }
}

export function getDateBudgetInfo(dateStr, budgetPrefs) {
  const parsed = parseLocalDate(dateStr) || new Date();
  const day = parsed.getDay();
  const isWeekend = day === 0 || day === 6;
  const targetMinutes = isWeekend
    ? Number(budgetPrefs?.weekendMinutes || 180)
    : Number(budgetPrefs?.weekdayMinutes || 120);
  const preferredStartTime = isWeekend
    ? budgetPrefs?.weekendStartTime || '10:00'
    : budgetPrefs?.preferredStartTime || '18:00';
  const maxMinutes = Math.max(
    targetMinutes,
    Number(budgetPrefs?.maxDailyMinutes || targetMinutes + 60)
  );

  return {
    isWeekend,
    targetMinutes,
    maxMinutes,
    preferredStartTime,
  };
}

function parseMinutes(hhmm = '18:00') {
  const [h, m] = String(hhmm || '18:00')
    .split(':')
    .map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 18 * 60;
  return h * 60 + m;
}

function formatClock(totalMinutes) {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Distributes missed/past-due sessions across upcoming days respecting
 * per-day study capacity and exam urgency instead of dumping all into tomorrow.
 */
export function planMissedSessionRebalance({
  missedSessions = [],
  existingSessions = [],
  exams = [],
  subjects = [],
  budgetPrefs,
  startDateStr = toLocalDateString(new Date()),
  horizonDays = 7,
} = {}) {
  if (!missedSessions.length) {
    return { proposals: [], unplaced: [] };
  }

  const subjectById = {};
  for (const s of subjects) subjectById[s.id] = s;

  const nearestExamDateBySubject = {};
  for (const exam of exams) {
    const days = getDaysRemaining(exam.exam_date);
    if (days !== null && days >= 0) {
      if (
        !nearestExamDateBySubject[exam.subject_id] ||
        exam.exam_date < nearestExamDateBySubject[exam.subject_id]
      ) {
        nearestExamDateBySubject[exam.subject_id] = exam.exam_date;
      }
    }
  }

  // Track scheduled active minutes & latest end clock per upcoming day
  const startObj = parseLocalDate(startDateStr) || new Date();
  const daySlots = [];
  for (let i = 0; i < horizonDays; i += 1) {
    const d = new Date(startObj);
    d.setDate(startObj.getDate() + i);
    const dateStr = toLocalDateString(d);
    const info = getDateBudgetInfo(dateStr, budgetPrefs);
    const activeOnDate = existingSessions.filter(
      (s) => s.session_date === dateStr && s.status !== 'Missed'
    );
    const usedMinutes = activeOnDate.reduce(
      (sum, s) => sum + Number(s.duration || 0),
      0
    );
    let nextStartMin = parseMinutes(info.preferredStartTime);
    for (const s of activeOnDate) {
      if (s.start_time) {
        const end = parseMinutes(s.start_time) + Number(s.duration || 30) + 10;
        if (end > nextStartMin) nextStartMin = end;
      }
    }
    daySlots.push({
      dateStr,
      targetMinutes: info.targetMinutes,
      maxMinutes: info.maxMinutes,
      usedMinutes,
      nextStartMin,
    });
  }

  // Prioritize missed sessions by priority + upcoming exam proximity
  const rankedMissed = [...missedSessions].sort((a, b) => {
    const aExamDays = getDaysRemaining(nearestExamDateBySubject[a.subject_id]);
    const bExamDays = getDaysRemaining(nearestExamDateBySubject[b.subject_id]);
    const aExamScore =
      aExamDays !== null && aExamDays >= 0 ? Math.max(0, 35 - aExamDays * 2) : 0;
    const bExamScore =
      bExamDays !== null && bExamDays >= 0 ? Math.max(0, 35 - bExamDays * 2) : 0;
    const aScore = (PRIORITY_WEIGHT[a.priority] ?? 16) + aExamScore;
    const bScore = (PRIORITY_WEIGHT[b.priority] ?? 16) + bExamScore;
    return bScore - aScore;
  });

  const proposals = [];
  const unplaced = [];

  for (const session of rankedMissed) {
    const duration = Math.max(15, Number(session.duration || 30));
    const examDeadline = nearestExamDateBySubject[session.subject_id] || null;

    // Prefer days strictly before any upcoming exam deadline and within targetMinutes first, then maxMinutes
    const findSlot = (strictTarget) =>
      daySlots.find((slot) => {
        if (examDeadline && slot.dateStr > examDeadline) return false;
        const cap = strictTarget ? slot.targetMinutes : slot.maxMinutes;
        return slot.usedMinutes + duration <= cap;
      });

    const chosen = findSlot(true) || findSlot(false);
    if (!chosen) {
      unplaced.push(session);
      continue;
    }

    const startTime = formatClock(chosen.nextStartMin);
    chosen.usedMinutes += duration;
    chosen.nextStartMin += duration + 10;

    proposals.push({
      sessionId: session.id,
      originalDate: session.session_date,
      newDate: chosen.dateStr,
      newStartTime: startTime,
      duration,
      priority: session.priority || 'Medium',
      subjectName: subjectById[session.subject_id]?.name || 'General Study',
      subjectColor: subjectById[session.subject_id]?.color || '#2563EB',
      notes: session.notes || session.session_type || 'Study Session',
      reason:
        chosen.usedMinutes <= chosen.targetMinutes
          ? `Fits within ${chosen.dateStr} daily study target`
          : `Placed within ${chosen.dateStr} max capacity`,
    });
  }

  return { proposals, unplaced };
}
