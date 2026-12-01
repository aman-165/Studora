import { getDaysRemaining, parseLocalDate, toLocalDateString } from '@/utils/dateUtils';
import { evaluateSubjectPriority } from '@/utils/priorityEngine';

/**
 * Generates deterministic, data-backed study insights from real user records.
 */
export function generateAnalyticsInsights({
  completedSessions = [],
  allSessions = [],
  subjects = [],
  exams = [],
  todayDate = new Date(),
  weeklyGoalHours = 18,
}) {
  const insights = [];
  const today = new Date(todayDate);
  today.setHours(0, 0, 0, 0);
  const todayStr = toLocalDateString(today);

  const dayMillis = 24 * 60 * 60 * 1000;

  // Compute Monday of current week & previous week
  const dayOfWeek = today.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const thisMonday = new Date(today);
  thisMonday.setDate(today.getDate() + diffToMonday);
  const thisMondayStr = toLocalDateString(thisMonday);

  const lastMonday = new Date(thisMonday);
  lastMonday.setDate(thisMonday.getDate() - 7);
  const lastMondayStr = toLocalDateString(lastMonday);

  const lastSunday = new Date(thisMonday);
  lastSunday.setDate(thisMonday.getDate() - 1);
  const lastSundayStr = toLocalDateString(lastSunday);

  let thisWeekMins = 0;
  let lastWeekMins = 0;
  let pomodoroMins = 0;
  let pomodoroCount = 0;
  const minsBySubject = {};
  const lastStudiedBySubject = {};

  for (const s of completedSessions) {
    const mins = Number(s.duration || 0);
    if (s.session_date >= thisMondayStr && s.session_date <= todayStr) {
      thisWeekMins += mins;
    } else if (s.session_date >= lastMondayStr && s.session_date <= lastSundayStr) {
      lastWeekMins += mins;
    }

    if (s.session_type === 'Pomodoro') {
      pomodoroMins += mins;
      pomodoroCount += 1;
    }

    if (s.subject_id) {
      minsBySubject[s.subject_id] = (minsBySubject[s.subject_id] || 0) + mins;
      if (
        !lastStudiedBySubject[s.subject_id] ||
        s.session_date > lastStudiedBySubject[s.subject_id]
      ) {
        lastStudiedBySubject[s.subject_id] = s.session_date;
      }
    }
  }

  // 1. Week-over-week trend
  if (thisWeekMins > 0 && lastWeekMins > 0) {
    const pctDelta = Math.round(((thisWeekMins - lastWeekMins) / lastWeekMins) * 100);
    if (pctDelta > 0) {
      insights.push({
        id: 'wow_up',
        tone: 'success',
        title: `You studied ${pctDelta}% more this week than last week`,
        detail: `${(thisWeekMins / 60).toFixed(1)} hrs logged this week vs ${(
          lastWeekMins / 60
        ).toFixed(1)} hrs last week.`,
      });
    } else if (pctDelta < -10) {
      insights.push({
        id: 'wow_down',
        tone: 'warning',
        title: `Study time is ${Math.abs(pctDelta)}% lower than last week`,
        detail: `${(thisWeekMins / 60).toFixed(1)} hrs logged so far against your ${weeklyGoalHours} hr weekly goal.`,
      });
    }
  } else if (thisWeekMins > 0) {
    insights.push({
      id: 'weekly_momentum',
      tone: 'accent',
      title: `${(thisWeekMins / 60).toFixed(1)} hours logged this week`,
      detail: `You are ${Math.min(
        100,
        Math.round((thisWeekMins / 60 / Math.max(1, weeklyGoalHours)) * 100)
      )}% toward your ${weeklyGoalHours}-hour weekly target.`,
    });
  }

  // 2. Average focus session duration
  if (pomodoroCount > 0) {
    const avgFocus = Math.round(pomodoroMins / pomodoroCount);
    insights.push({
      id: 'avg_focus',
      tone: 'accent',
      title: `Your average focus session is ${avgFocus} minutes`,
      detail: `Across ${pomodoroCount} completed Pomodoro sprint${
        pomodoroCount > 1 ? 's' : ''
      }.`,
    });
  }

  // 3. Approaching exam vs syllabus gap + neglected highest-priority subject
  const enrichedSubjects = subjects.map((subj) => {
    const topics = (subj.units || []).flatMap((u) => u.topics || []);
    const totalTopics = topics.length;
    const completedTopics = topics.filter((t) => t.status === 'Completed').length;
    const revisionTopics = topics.filter(
      (t) => t.status === 'Needs Revision'
    ).length;
    const completionPct =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    const upcomingExam = exams
      .filter((e) => e.subject_id === subj.id)
      .map((e) => ({ ...e, days: getDaysRemaining(e.exam_date) }))
      .filter((e) => e.days !== null && e.days >= 0)
      .sort((a, b) => a.days - b.days)[0];

    const effectiveDate = upcomingExam?.exam_date || subj.exam_date;
    const daysRemaining = getDaysRemaining(effectiveDate);

    const priority = evaluateSubjectPriority(
      { ...subj, exam_date: effectiveDate },
      {
        completionPercentage: completionPct,
        pendingTopics: totalTopics - completedTopics,
        totalTopics,
        revisionTopics,
        daysRemaining,
        units: subj.units || [],
      }
    );

    return {
      ...subj,
      totalTopics,
      completionPct,
      daysRemaining,
      priority,
      studiedMins: minsBySubject[subj.id] || 0,
      lastStudiedDate: lastStudiedBySubject[subj.id] || null,
    };
  });

  const urgentExamSubject = enrichedSubjects
    .filter(
      (s) =>
        s.daysRemaining !== null &&
        s.daysRemaining >= 0 &&
        s.daysRemaining <= 10 &&
        s.completionPct < 75
    )
    .sort((a, b) => a.daysRemaining - b.daysRemaining)[0];

  if (urgentExamSubject) {
    insights.push({
      id: 'exam_risk',
      tone: 'danger',
      title: `${urgentExamSubject.name} is ${urgentExamSubject.completionPct}% complete with ${urgentExamSubject.daysRemaining} day${
        urgentExamSubject.daysRemaining === 1 ? '' : 's'
      } to exam`,
      detail: urgentExamSubject.priority.recommendation,
    });
  }

  const topPriority = [...enrichedSubjects].sort(
    (a, b) => b.priority.score - a.priority.score
  )[0];
  if (topPriority && (topPriority.priority.level === 'Critical' || topPriority.priority.level === 'High')) {
    if (topPriority.lastStudiedDate) {
      const lastDateObj = parseLocalDate(topPriority.lastStudiedDate);
      const gapDays = lastDateObj
        ? Math.round((today.getTime() - lastDateObj.getTime()) / dayMillis)
        : 0;
      if (gapDays >= 3) {
        insights.push({
          id: 'neglected_priority',
          tone: 'warning',
          title: `Your highest-priority subject (${topPriority.name}) hasn't been studied in ${gapDays} days`,
          detail: 'Schedule a focused sprint today to reduce exam risk.',
        });
      }
    } else if (completedSessions.length > 0) {
      insights.push({
        id: 'never_studied_priority',
        tone: 'warning',
        title: `No study hours logged yet for ${topPriority.name} (${topPriority.priority.level} priority)`,
        detail: 'Start a 25-minute Focus session to build momentum.',
      });
    }
  }

  // 4. Subject balance (most vs least studied when >= 2 subjects)
  if (enrichedSubjects.length >= 2 && completedSessions.length > 0) {
    const sortedByTime = [...enrichedSubjects].sort(
      (a, b) => b.studiedMins - a.studiedMins
    );
    const most = sortedByTime[0];
    const least = sortedByTime[sortedByTime.length - 1];
    if (most.studiedMins > least.studiedMins) {
      insights.push({
        id: 'subject_balance',
        tone: 'neutral',
        title: `Most studied: ${most.name} (${(most.studiedMins / 60).toFixed(1)}h) · Least studied: ${least.name} (${(least.studiedMins / 60).toFixed(1)}h)`,
        detail: 'Check whether your least-studied subject has an upcoming test.',
      });
    }
  }

  // 5. Missed sessions prompt
  const missedCount = allSessions.filter((s) => s.status === 'Missed').length;
  if (missedCount > 0) {
    insights.push({
      id: 'missed_sessions',
      tone: 'warning',
      title: `${missedCount} missed study session${missedCount > 1 ? 's' : ''} waiting to be rescheduled`,
      detail: 'Open Study Planner to move missed blocks into open slots.',
    });
  }

  return insights.slice(0, 4);
}
