import { supabase } from '@/lib/supabase';
import { generateAnalyticsInsights } from '@/utils/analyticsInsights';
import {
  calculateStudyStreaks,
  getLast7Days,
  getStartOfWeekDateString,
  toLocalDateString,
} from '@/utils/dateUtils';
import {
  buildStudyHeatmapWeeks,
  buildWeeklyChallenges,
  calculateLevelProgress,
} from '@/utils/gamificationAndWidgets';
import { throwServiceError } from '@/utils/errorHandler';
import { assertServiceReady } from '@/utils/validation';

function getLastNDays(count) {
  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    days.push({
      dateStr: toLocalDateString(d),
      shortLabel: d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
      weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
    });
  }
  return days;
}

export async function fetchAnalyticsWorkspace(userId, weeklyGoalHours = 18) {
  assertServiceReady(supabase, userId);

  const [subjectsRes, tasksRes, sessionsRes, examsRes] = await Promise.all([
    supabase
      .from('subjects')
      .select(
        `
        id,
        name,
        color,
        difficulty,
        confidence_level,
        exam_date,
        units (
          id,
          title,
          unit_number,
          topics (
            id,
            status
          )
        )
      `
      )
      .eq('user_id', userId)
      .order('name', { ascending: true }),
    supabase
      .from('tasks')
      .select('id, status')
      .eq('user_id', userId)
      .limit(1000),
    supabase
      .from('study_sessions')
      .select('id, subject_id, session_date, duration, session_type, status, completed')
      .eq('user_id', userId)
      .order('session_date', { ascending: false })
      .limit(1000),
    supabase
      .from('exams')
      .select('id, subject_id, exam_name, exam_date')
      .eq('user_id', userId),
  ]);

  if (subjectsRes.error) throwServiceError(subjectsRes.error, 'Failed to load analytics subjects.');
  if (tasksRes.error) throwServiceError(tasksRes.error, 'Failed to load analytics tasks.');
  if (sessionsRes.error) throwServiceError(sessionsRes.error, 'Failed to load study history analytics.');
  if (examsRes.error) throwServiceError(examsRes.error, 'Failed to load analytics exams.');

  const subjects = subjectsRes.data || [];
  const tasks = tasksRes.data || [];
  const sessions = sessionsRes.data || [];
  const exams = examsRes.data || [];

  const completedSessions = sessions.filter(
    (s) => s.completed || s.status === 'Completed'
  );

  const todayStr = toLocalDateString(new Date());
  const startOfWeekStr = getStartOfWeekDateString();
  const last30Days = getLastNDays(30);
  const thirtyDaysAgoStr = last30Days[0].dateStr;

  // Minutes aggregations
  const minutesByDate = {};
  const minutesBySubject = {};
  const weeklyActiveDaySet = new Set();
  let totalMinutes = 0;
  let weeklyMinutes = 0;
  let monthlyMinutes = 0;
  let weeklyCompletedSessions = 0;

  for (const s of completedSessions) {
    const mins = Number(s.duration || 0);
    totalMinutes += mins;
    minutesByDate[s.session_date] = (minutesByDate[s.session_date] || 0) + mins;

    if (s.session_date >= startOfWeekStr && s.session_date <= todayStr) {
      weeklyMinutes += mins;
      weeklyCompletedSessions += 1;
      if (mins > 0) weeklyActiveDaySet.add(s.session_date);
    }
    if (s.session_date >= thirtyDaysAgoStr && s.session_date <= todayStr) {
      monthlyMinutes += mins;
    }

    const subjKey = s.subject_id || 'general';
    minutesBySubject[subjKey] = (minutesBySubject[subjKey] || 0) + mins;
  }

  const totalStudyHours = Number((totalMinutes / 60).toFixed(1));
  const weeklyStudyHours = Number((weeklyMinutes / 60).toFixed(1));
  const monthlyStudyHours = Number((monthlyMinutes / 60).toFixed(1));

  // Weekly & Monthly series
  const weeklyChart = getLast7Days().map((d) => ({
    day: d.label,
    fullLabel: d.fullLabel,
    minutes: minutesByDate[d.dateStr] || 0,
    hours: Number(((minutesByDate[d.dateStr] || 0) / 60).toFixed(2)),
  }));

  const monthlyChart = last30Days.map((d) => ({
    date: d.shortLabel,
    minutes: minutesByDate[d.dateStr] || 0,
    hours: Number(((minutesByDate[d.dateStr] || 0) / 60).toFixed(2)),
  }));

  // Consistency (last 30 days)
  const activeDaysLast30 = last30Days.filter(
    (d) => (minutesByDate[d.dateStr] || 0) > 0
  ).length;
  const consistencyScore = Math.round((activeDaysLast30 / 30) * 100);

  const consistencyGrid = last30Days.map((d) => {
    const mins = minutesByDate[d.dateStr] || 0;
    const level = mins === 0 ? 0 : mins < 30 ? 1 : mins < 75 ? 2 : 3;
    return {
      dateStr: d.dateStr,
      label: d.shortLabel,
      minutes: mins,
      level,
    };
  });

  // Subject-wise time distribution
  const subjectDistribution = subjects
    .map((s) => {
      const mins = minutesBySubject[s.id] || 0;
      return {
        id: s.id,
        name: s.name,
        color: s.color || '#2563EB',
        minutes: mins,
        hours: Number((mins / 60).toFixed(1)),
      };
    })
    .filter((item) => item.minutes > 0);

  if ((minutesBySubject.general || 0) > 0) {
    subjectDistribution.push({
      id: 'general',
      name: 'General Study',
      color: '#64748B',
      minutes: minutesBySubject.general,
      hours: Number((minutesBySubject.general / 60).toFixed(1)),
    });
  }

  // Syllabus completion breakdown
  let totalTopics = 0;
  let completedTopics = 0;
  let revisionTopics = 0;
  let completedSubjectsCount = 0;

  const syllabusBreakdown = subjects.map((s) => {
    const topics = (s.units || []).flatMap((u) => u.topics || []);
    const subjTotal = topics.length;
    const subjCompleted = topics.filter((t) => t.status === 'Completed').length;
    const subjRevision = topics.filter(
      (t) => t.status === 'Needs Revision'
    ).length;
    const pct =
      subjTotal > 0 ? Math.round((subjCompleted / subjTotal) * 100) : 0;

    totalTopics += subjTotal;
    completedTopics += subjCompleted;
    revisionTopics += subjRevision;
    if (subjTotal > 0 && subjCompleted === subjTotal) {
      completedSubjectsCount += 1;
    }

    return {
      id: s.id,
      name: s.name,
      color: s.color || '#2563EB',
      completionPercentage: pct,
      completedTopics: subjCompleted,
      totalTopics: subjTotal,
    };
  });

  const overallSyllabusPct =
    totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  const totalTasks = tasks.length;
  const tasksCompleted = tasks.filter((t) => t.status === 'Completed').length;
  const focusSessionsCompleted = completedSessions.filter(
    (s) => s.session_type === 'Pomodoro'
  ).length;
  const revisionSessionsCount = completedSessions.filter(
    (s) => s.session_type === 'Revision'
  ).length;

  const streaks = calculateStudyStreaks(
    completedSessions.map((s) => s.session_date)
  );

  // XP & Milestones
  const xpPoints =
    completedSessions.length * 25 +
    completedTopics * 15 +
    tasksCompleted * 10;

  const achievements = [
    {
      id: 'first_session',
      title: 'First Study Session',
      description: 'Complete your first logged study or focus session.',
      unlocked: completedSessions.length >= 1,
      progress: `${Math.min(1, completedSessions.length)}/1 session`,
    },
    {
      id: 'streak_3',
      title: '3-Day Streak',
      description: 'Study consistently for 3 consecutive days.',
      unlocked: streaks.longestStreak >= 3,
      progress: `${Math.min(3, streaks.longestStreak)}/3 days`,
    },
    {
      id: 'streak_7',
      title: '7-Day Streak',
      description: 'Maintain a full 7-day study habit streak.',
      unlocked: streaks.longestStreak >= 7,
      progress: `${Math.min(7, streaks.longestStreak)}/7 days`,
    },
    {
      id: 'ten_hours',
      title: '10 Hours Studied',
      description: 'Log 10 cumulative hours of focused preparation.',
      unlocked: totalStudyHours >= 10,
      progress: `${Math.min(10, totalStudyHours)}/10 hrs`,
    },
    {
      id: 'subject_complete',
      title: 'First Subject Completed',
      description: 'Reach 100% topic completion on any subject.',
      unlocked: completedSubjectsCount >= 1,
      progress: `${Math.min(1, completedSubjectsCount)}/1 subject`,
    },
    {
      id: 'revision_master',
      title: 'Revision Master',
      description: 'Complete 5 revision sessions or clear revision topics.',
      unlocked:
        revisionSessionsCount >= 5 ||
        (completedTopics >= 10 && revisionTopics === 0),
      progress: `${Math.min(5, revisionSessionsCount)}/5 revision blocks`,
    },
  ];

  const insights = generateAnalyticsInsights({
    completedSessions,
    allSessions: sessions,
    subjects,
    exams,
    weeklyGoalHours: Number(weeklyGoalHours || 18),
  });

  const normalizedWeeklyGoal = Number(weeklyGoalHours || 18);
  const heatmapWeeks = buildStudyHeatmapWeeks(minutesByDate, { weeks: 12 });
  const levelProgress = calculateLevelProgress(xpPoints);
  const weeklyChallenges = buildWeeklyChallenges({
    weeklyStudyHours,
    weeklyGoalHours: normalizedWeeklyGoal,
    activeDaysThisWeek: weeklyActiveDaySet.size,
    weeklyCompletedSessions,
  });

  return {
    kpis: {
      totalStudyHours,
      weeklyStudyHours,
      monthlyStudyHours,
      weeklyGoalHours: normalizedWeeklyGoal,
      overallSyllabusPct,
      completedTopics,
      totalTopics,
      tasksCompleted,
      totalTasks,
      focusSessionsCompleted,
      totalCompletedSessions: completedSessions.length,
      consistencyScore,
      activeDaysLast30,
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      xpPoints,
    },
    weeklyChart,
    monthlyChart,
    subjectDistribution,
    syllabusBreakdown,
    consistencyGrid,
    heatmapWeeks,
    levelProgress,
    weeklyChallenges,
    achievements,
    insights,
  };
}
