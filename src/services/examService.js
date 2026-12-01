import { supabase } from '@/lib/supabase';
import { analyzeQuestionBankFrequency } from '@/utils/academic/questionFrequency';
import { getDaysRemaining, toLocalDateString } from '@/utils/dateUtils';
import { throwServiceError } from '@/utils/errorHandler';
import { predictExamRisk } from '@/utils/academicHealth';
import { calculateExamReadiness } from '@/utils/examReadiness';
import { evaluateSubjectPriority } from '@/utils/priorityEngine';
import { assertServiceReady, validateExamPayload } from '@/utils/validation';

function buildExamWarnings(daysRemaining, completionPercentage, priorityLevel, pendingTopics) {
  const warnings = [];
  if (daysRemaining === null || daysRemaining < 0) return warnings;

  if (daysRemaining <= 7) {
    warnings.push({
      type: 'approaching',
      label: 'Exam approaching',
      tone: daysRemaining <= 3 ? 'danger' : 'warning',
    });
  }

  if (completionPercentage < 75 && daysRemaining <= 14) {
    warnings.push({
      type: 'incomplete',
      label: `Preparation incomplete (${pendingTopics} topic${pendingTopics === 1 ? '' : 's'} left)`,
      tone: completionPercentage < 45 ? 'danger' : 'warning',
    });
  }

  if (priorityLevel === 'Critical' || (priorityLevel === 'High' && completionPercentage < 60)) {
    warnings.push({
      type: 'high_risk',
      label: 'High-risk subject',
      tone: 'danger',
    });
  }

  return warnings;
}

function isOptionalExamTableMissing(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  );
}

export async function fetchExamsWorkspace(userId) {
  assertServiceReady(supabase, userId);

  const [examsRes, subjectsRes, tasksRes, sessionsRes, questionsRes, quizRes] = await Promise.all([
    supabase
      .from('exams')
      .select('id, subject_id, exam_name, exam_date, exam_time, exam_type, notes')
      .eq('user_id', userId)
      .order('exam_date', { ascending: true }),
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
        units (
          id,
          title,
          unit_number,
          topics (
            id,
            title,
            status,
            difficulty,
            estimated_duration
          )
        )
      `
      )
      .eq('user_id', userId)
      .order('name', { ascending: true }),
    supabase
      .from('tasks')
      .select('id, subject_id, task_type, status')
      .eq('user_id', userId)
      .eq('status', 'Completed'),
    supabase
      .from('study_sessions')
      .select('id, subject_id, session_date, duration, completed, status')
      .eq('user_id', userId),
    supabase
      .from('topic_questions')
      .select('id, subject_id, topic_id, question_text, question_type, difficulty, marks, source_type, source_reference, practice_count, correct_count')
      .eq('user_id', userId)
      .limit(500),
    supabase
      .from('quiz_attempts')
      .select('id, subject_id, score_pct, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  if (examsRes.error) throw examsRes.error;
  if (subjectsRes.error) throw subjectsRes.error;
  if (tasksRes.error) throw tasksRes.error;
  if (sessionsRes.error) throw sessionsRes.error;
  if (questionsRes.error && !isOptionalExamTableMissing(questionsRes.error)) {
    throw questionsRes.error;
  }
  if (quizRes.error && !isOptionalExamTableMissing(quizRes.error)) {
    throw quizRes.error;
  }

  const allQuestions = questionsRes.error ? [] : questionsRes.data || [];
  const allQuizzes = quizRes.error ? [] : quizRes.data || [];

  const subjects = subjectsRes.data || [];
  const completedTasks = tasksRes.data || [];
  const sessions = sessionsRes.data || [];

  const practiceCountBySubject = {};
  for (const t of completedTasks) {
    if (
      t.subject_id &&
      (t.task_type === 'Practice Questions' ||
        t.task_type === 'Mock Test' ||
        t.task_type === 'Revision')
    ) {
      practiceCountBySubject[t.subject_id] =
        (practiceCountBySubject[t.subject_id] || 0) + 1;
    }
  }

  const cutoff14 = new Date();
  cutoff14.setDate(cutoff14.getDate() - 14);
  const cutoff14Str = toLocalDateString(cutoff14);

  const studyHoursBySubject = {};
  const recent14DayMinutesBySubject = {};
  const missedSessionsBySubject = {};
  for (const s of sessions) {
    if (!s.subject_id) continue;
    if (s.completed || s.status === 'Completed') {
      studyHoursBySubject[s.subject_id] =
        (studyHoursBySubject[s.subject_id] || 0) + Number(s.duration || 0) / 60;
      if (s.session_date && s.session_date >= cutoff14Str) {
        recent14DayMinutesBySubject[s.subject_id] =
          (recent14DayMinutesBySubject[s.subject_id] || 0) + Number(s.duration || 0);
      }
    } else if (s.status === 'Missed') {
      missedSessionsBySubject[s.subject_id] =
        (missedSessionsBySubject[s.subject_id] || 0) + 1;
    }
  }

  const subjectStatsMap = {};

  for (const s of subjects) {
    const allTopics = (s.units || []).flatMap((u) => u.topics || []);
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

    subjectStatsMap[s.id] = {
      ...s,
      totalTopics,
      completedTopics,
      pendingTopics,
      revisionTopics,
      remainingEstimatedMinutes,
      completionPercentage,
    };
  }

  const allExams = examsRes.data || [];
  const enrichedExams = allExams.map((exam) => {
    const subj = subjectStatsMap[exam.subject_id];
    const daysRemaining = getDaysRemaining(exam.exam_date);
    const completionPercentage = subj?.completionPercentage ?? 0;
    const pendingTopics = subj?.pendingTopics ?? 0;
    const totalTopics = subj?.totalTopics ?? 0;
    const revisionTopics = subj?.revisionTopics ?? 0;

    const upcomingCollisions =
      daysRemaining !== null && daysRemaining >= 0
        ? allExams.filter((other) => {
            if (other.id === exam.id) return false;
            const otherDays = getDaysRemaining(other.exam_date);
            return (
              otherDays !== null &&
              otherDays >= 0 &&
              Math.abs(otherDays - daysRemaining) <= 3
            );
          }).length
        : 0;

    const priority = evaluateSubjectPriority(
      { ...(subj || {}), exam_date: exam.exam_date },
      {
        completionPercentage,
        pendingTopics,
        totalTopics,
        revisionTopics,
        daysRemaining,
        units: subj?.units || [],
        remainingEstimatedMinutes: subj?.remainingEstimatedMinutes ?? 0,
      }
    );

    const warnings = buildExamWarnings(
      daysRemaining,
      completionPercentage,
      priority.level,
      pendingTopics
    );

    const subjectQuestions = allQuestions.filter((q) => q.subject_id === exam.subject_id);
    const subjectTopics = (subj?.units || []).flatMap((u) => u.topics || []);
    const questionInsights = analyzeQuestionBankFrequency(subjectQuestions, subjectTopics);

    const subjectQuizzes = allQuizzes.filter((q) => q.subject_id === exam.subject_id);
    const avgQuizAccuracy =
      subjectQuizzes.length > 0
        ? Math.round(
            subjectQuizzes.reduce((sum, q) => sum + Number(q.score_pct || 0), 0) /
              subjectQuizzes.length
          )
        : null;

    const readiness = calculateExamReadiness({
      totalTopics,
      completedTopics: subj?.completedTopics ?? 0,
      revisionTopics,
      confidenceLevel: subj?.confidence_level ?? 3,
      units: subj?.units || [],
      completedPracticeTasks: practiceCountBySubject[exam.subject_id] || 0,
      studyHours: studyHoursBySubject[exam.subject_id] || 0,
      daysRemaining,
      quizAccuracyPct: avgQuizAccuracy,
    });

    const riskPrediction = predictExamRisk({
      subjectName: subj?.name || 'Subject',
      daysRemaining,
      totalTopics,
      pendingTopics,
      completionPercentage,
      confidenceLevel: subj?.confidence_level ?? 3,
      recent14DayMinutes: recent14DayMinutesBySubject[exam.subject_id] || 0,
      remainingEstimatedMinutes: subj?.remainingEstimatedMinutes ?? 0,
      upcomingCollisions,
      missedSessionsCount: missedSessionsBySubject[exam.subject_id] || 0,
    });

    return {
      ...exam,
      subjectName: subj?.name || 'Subject',
      subjectCode: subj?.subject_code || '',
      subjectColor: subj?.color || '#2563EB',
      totalTopics,
      completedTopics: subj?.completedTopics ?? 0,
      pendingTopics,
      revisionTopics,
      completionPercentage,
      daysRemaining,
      priority,
      warnings,
      readiness,
      riskPrediction,
      questionInsights,
      avgQuizAccuracy,
      subjectDetails: subj || null,
    };
  });

  return {
    exams: enrichedExams,
    subjects,
  };
}

export async function createExam(userId, payload) {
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

export async function updateExam(examId, payload, userId) {
  assertServiceReady(supabase, userId);
  const clean = validateExamPayload(payload);

  const { data, error } = await supabase
    .from('exams')
    .update(clean)
    .eq('id', examId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throwServiceError(error, 'Failed to update exam.');
  return data;
}

export async function deleteExam(examId, userId) {
  assertServiceReady(supabase, userId);
  const { error } = await supabase
    .from('exams')
    .delete()
    .eq('id', examId)
    .eq('user_id', userId);
  if (error) throwServiceError(error, 'Failed to delete exam.');
}
