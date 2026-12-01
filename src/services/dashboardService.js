import { supabase } from '@/lib/supabase';
import {
  calculateStudyStreaks,
  getDaysRemaining,
  getLast7Days,
  getStartOfWeekDateString,
  toLocalDateString,
} from '@/utils/dateUtils';
import { throwServiceError } from '@/utils/errorHandler';
import { calculateAcademicHealth } from '@/utils/academicHealth';
import { analyzePlanAdaptation } from '@/utils/academic/planAdaptationEngine';
import { computeStudentPaceProfile } from '@/utils/academic/studyTimeCalibration';
import { evaluateSubjectPriority } from '@/utils/priorityEngine';
import { isRevisionDue } from '@/utils/revisionScheduler';
import { generateStudyRecommendations } from '@/utils/studyRecommendationEngine';
import {
  assertServiceReady,
  validateExamPayload,
  validateSubjectPayload,
  validateTaskPayload,
} from '@/utils/validation';

export async function fetchDashboardOverview(userId, weeklyGoalHours = 18) {
  assertServiceReady(supabase, userId);

  const [subjectsRes, examsRes, tasksRes, sessionsRes] = await Promise.all([
    supabase
      .from('subjects')
      .select(
        `
        id,
        name,
        subject_code,
        color,
        difficulty,
        confidence_level,
        exam_date,
        units (
          id,
          title,
          unit_number,
          topics (
            *
          )
        )
      `
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('exams')
      .select('id, subject_id, exam_name, exam_date, exam_time, exam_type')
      .eq('user_id', userId)
      .order('exam_date', { ascending: true }),
    supabase
      .from('tasks')
      .select('id, subject_id, topic_id, title, task_type, due_date, priority, status, estimated_duration')
      .eq('user_id', userId)
      .order('due_date', { ascending: true })
      .limit(500),
    supabase
      .from('study_sessions')
      .select('id, subject_id, topic_id, session_date, start_time, duration, priority, session_type, status, notes, completed')
      .eq('user_id', userId)
      .order('session_date', { ascending: false })
      .limit(1000),
  ]);

  if (subjectsRes.error) throwServiceError(subjectsRes.error, 'Failed to load dashboard subjects.');
  if (examsRes.error) throwServiceError(examsRes.error, 'Failed to load dashboard exams.');
  if (tasksRes.error) throwServiceError(tasksRes.error, 'Failed to load dashboard tasks.');
  if (sessionsRes.error) throwServiceError(sessionsRes.error, 'Failed to load dashboard sessions.');

  const subjects = subjectsRes.data || [];
  const exams = examsRes.data || [];
  const tasks = tasksRes.data || [];
  const sessions = sessionsRes.data || [];

  const todayStr = toLocalDateString(new Date());
  const startOfWeekStr = getStartOfWeekDateString();

  // Map earliest upcoming exam date per subject
  const nextExamBySubject = {};
  for (const exam of exams) {
    const days = getDaysRemaining(exam.exam_date);
    if (days !== null && days >= 0) {
      if (
        !nextExamBySubject[exam.subject_id] ||
        exam.exam_date < nextExamBySubject[exam.subject_id]
      ) {
        nextExamBySubject[exam.subject_id] = exam.exam_date;
      }
    }
  }

  // Enrich subjects with dynamic topic counts, study minutes, and priority
  let globalTotalTopics = 0;
  let globalCompletedTopics = 0;

  const topicTitleById = {};
  const dailyAvailableHours = Number((weeklyGoalHours / 7).toFixed(1));
  const subjectById = {};
  const enrichedSubjects = subjects.map((subject) => {
    for (const unit of subject.units || []) {
      for (const topic of unit.topics || []) {
        topicTitleById[topic.id] = topic.title;
      }
    }
    const allTopics = (subject.units || []).flatMap((u) => u.topics || []);
    const totalTopics = allTopics.length;
    const completedTopics = allTopics.filter(
      (t) => t.status === 'Completed'
    ).length;
    const revisionTopics = allTopics.filter(
      (t) => t.status === 'Needs Revision'
    ).length;
    const pendingTopics = totalTopics - completedTopics;
    const remainingEstimatedMinutes = allTopics
      .filter((t) => t.status !== 'Completed')
      .reduce((sum, t) => sum + Number(t.estimated_duration || 30), 0);
    const completionPercentage =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    globalTotalTopics += totalTopics;
    globalCompletedTopics += completedTopics;

    const effectiveExamDate = nextExamBySubject[subject.id] || subject.exam_date;
    const daysRemaining = getDaysRemaining(effectiveExamDate);

    const priority = evaluateSubjectPriority(
      { ...subject, exam_date: effectiveExamDate },
      {
        completionPercentage,
        pendingTopics,
        totalTopics,
        revisionTopics,
        daysRemaining,
        units: subject.units || [],
        remainingEstimatedMinutes,
        dailyAvailableHours,
      }
    );

    const enriched = {
      ...subject,
      totalTopics,
      completedTopics,
      pendingTopics,
      revisionTopics,
      completionPercentage,
      effectiveExamDate,
      priority,
    };

    subjectById[subject.id] = enriched;
    return enriched;
  });

  const overallSyllabusPercentage =
    globalTotalTopics > 0
      ? Math.round((globalCompletedTopics / globalTotalTopics) * 100)
      : 0;

  // Weekly study hours
  const completedSessions = sessions.filter(
    (s) => s.completed || s.status === 'Completed'
  );
  const weekMinutes = completedSessions
    .filter((s) => s.session_date >= startOfWeekStr && s.session_date <= todayStr)
    .reduce((acc, s) => acc + Number(s.duration || 0), 0);
  const studyHoursThisWeek = Number((weekMinutes / 60).toFixed(1));

  // Last 7 days chart data
  const last7Days = getLast7Days();
  const minutesByDate = {};
  for (const s of completedSessions) {
    minutesByDate[s.session_date] =
      (minutesByDate[s.session_date] || 0) + Number(s.duration || 0);
  }
  const weeklyActivity = last7Days.map((day) => ({
    day: day.label,
    fullLabel: day.fullLabel,
    hours: Number(((minutesByDate[day.dateStr] || 0) / 60).toFixed(2)),
    minutes: minutesByDate[day.dateStr] || 0,
  }));

  // Streaks
  const { currentStreak, longestStreak } = calculateStudyStreaks(
    completedSessions.map((s) => s.session_date)
  );

  // Upcoming exams
  const upcomingExams = exams
    .map((exam) => {
      const daysRemaining = getDaysRemaining(exam.exam_date);
      const subject = subjectById[exam.subject_id];
      return {
        ...exam,
        daysRemaining,
        subjectName: subject?.name || 'General',
        subjectColor: subject?.color || '#2563EB',
        completionPercentage: subject?.completionPercentage ?? 0,
        priorityLevel: subject?.priority?.level || 'Medium',
      };
    })
    .filter((exam) => exam.daysRemaining !== null && exam.daysRemaining >= 0)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  // Today's study plan (today's planned/completed study sessions + today's/overdue tasks)
  const todaysSessionItems = sessions
    .filter((s) => s.session_date === todayStr)
    .map((s) => {
      const subj = subjectById[s.subject_id];
      const isDone = Boolean(s.completed || s.status === 'Completed');
      const topicTitle = topicTitleById[s.topic_id];
      return {
        id: s.id,
        itemType: 'session',
        title:
          topicTitle ||
          s.notes ||
          `${subj?.name || 'General Study'} — ${s.session_type}`,
        subject_id: s.subject_id,
        topic_id: s.topic_id,
        subjectName: subj?.name || 'General',
        subjectColor: subj?.color || '#2563EB',
        estimated_duration: s.duration || 25,
        priority: s.priority || 'Medium',
        status: isDone ? 'Completed' : s.status || 'Planned',
        start_time: s.start_time,
        session_type: s.session_type,
      };
    });

  const todaysTaskItems = tasks
    .filter((task) => {
      if (task.status === 'Completed') {
        return task.due_date === todayStr;
      }
      return !task.due_date || task.due_date <= todayStr;
    })
    .map((task) => ({
      ...task,
      itemType: 'task',
      subjectName: subjectById[task.subject_id]?.name || 'General',
      subjectColor: subjectById[task.subject_id]?.color || '#2563EB',
    }));

  const todaysTasks = [...todaysSessionItems, ...todaysTaskItems]
    .sort((a, b) => {
      const aDone = a.status === 'Completed' ? 1 : 0;
      const bDone = b.status === 'Completed' ? 1 : 0;
      return aDone - bDone;
    })
    .slice(0, 8);

  // Due spaced revisions across all subjects
  const dueRevisions = [];
  for (const subject of enrichedSubjects) {
    for (const unit of subject.units || []) {
      for (const topic of unit.topics || []) {
        if (isRevisionDue(topic, todayStr)) {
          dueRevisions.push({
            ...topic,
            subjectId: subject.id,
            subjectName: subject.name,
            subjectColor: subject.color || '#2563EB',
            unitNumber: unit.unit_number,
            examDate: subject.effectiveExamDate || null,
          });
        }
      }
    }
  }

  // Priority subjects & smart recommendations skip archived subjects when present
  const activeSubjects = enrichedSubjects.filter((s) => !s.is_archived);
  const prioritySubjects = [...activeSubjects]
    .sort((a, b) => b.priority.score - a.priority.score)
    .slice(0, 4);

  const studyRecommendations = generateStudyRecommendations({
    subjects: activeSubjects,
    exams,
    tasks,
    sessions,
    todayStr,
  });

  const allActiveTopics = activeSubjects.flatMap((s) =>
    (s.units || []).flatMap((u) => u.topics || [])
  );
  const paceProfile = computeStudentPaceProfile(sessions, allActiveTopics);
  const adaptationProposal = analyzePlanAdaptation({
    subjects: activeSubjects,
    exams,
    tasks,
    sessions,
    todayStr,
  });

  const overdueTasksCount = tasks.filter(
    (t) => t.status !== 'Completed' && t.due_date && t.due_date < todayStr
  ).length;

  const academicHealth = calculateAcademicHealth({
    subjects: enrichedSubjects,
    upcomingExams,
    studyHoursThisWeek,
    weeklyGoalHours: Number(weeklyGoalHours || 18),
    currentStreak,
    overdueTasksCount,
  });

  return {
    stats: {
      totalSubjects: enrichedSubjects.length,
      overallSyllabusPercentage,
      completedTopics: globalCompletedTopics,
      totalTopics: globalTotalTopics,
      studyHoursThisWeek,
      weeklyGoalHours: Number(weeklyGoalHours || 18),
      upcomingExamsCount: upcomingExams.length,
      nextExamDays: upcomingExams[0]?.daysRemaining ?? null,
    },
    academicHealth,
    paceProfile,
    adaptationProposal,
    weakTopics: adaptationProposal.weakTopics || [],
    todaysTasks,
    dueRevisions: dueRevisions.slice(0, 5),
    upcomingExams: upcomingExams.slice(0, 5),
    subjects: enrichedSubjects,
    weeklyActivity,
    prioritySubjects,
    studyRecommendations: studyRecommendations.recommendations,
    rawExams: exams,
    rawTasks: tasks,
    streak: {
      currentStreak,
      longestStreak,
      weeklyGoalHours: Number(weeklyGoalHours || 18),
      studyHoursThisWeek,
    },
  };
}

export async function createQuickSubject(userId, payload) {
  assertServiceReady(supabase, userId);
  const clean = validateSubjectPayload(payload);
  const { data, error } = await supabase
    .from('subjects')
    .insert({
      user_id: userId,
      name: clean.name,
      subject_code: clean.subject_code,
      semester: clean.semester,
      color: clean.color,
      difficulty: clean.difficulty,
      confidence_level: clean.confidence_level,
      exam_date: clean.exam_date,
    })
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to create subject.');
  return data;
}

export async function createQuickTask(userId, payload) {
  assertServiceReady(supabase, userId);
  const clean = validateTaskPayload({
    ...payload,
    due_date: payload.due_date || toLocalDateString(new Date()),
    status: 'To Do',
  });
  const { data, error } = await supabase
    .from('tasks')
    .insert({
      user_id: userId,
      subject_id: clean.subject_id,
      title: clean.title,
      task_type: clean.task_type,
      due_date: clean.due_date,
      priority: clean.priority,
      status: 'To Do',
      estimated_duration: clean.estimated_duration,
    })
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to create task.');
  return data;
}

export async function createQuickExam(userId, payload) {
  assertServiceReady(supabase, userId);
  const clean = validateExamPayload(payload);
  const { data, error } = await supabase
    .from('exams')
    .insert({
      user_id: userId,
      ...clean,
    })
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to create exam.');
  return data;
}

export async function toggleDashboardTaskComplete(task, userId) {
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

  if (error) throwServiceError(error, 'Failed to update task.');
  return data;
}

export async function toggleDashboardSessionComplete(sessionItem, userId) {
  assertServiceReady(supabase, userId);
  const isCompleted = sessionItem.status === 'Completed';
  const nextStatus = isCompleted ? 'Planned' : 'Completed';
  const { data, error } = await supabase
    .from('study_sessions')
    .update({
      status: nextStatus,
      completed: !isCompleted,
    })
    .eq('id', sessionItem.id)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to update study session.');
  return data;
}
