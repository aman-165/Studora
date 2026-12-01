import {
  computeStudentPaceProfile,
  estimateAdaptiveTopicMinutes,
} from '@/utils/academic/studyTimeCalibration';
import { getDaysRemaining, parseLocalDate, toLocalDateString } from '@/utils/dateUtils';
import { evaluateSubjectPriority, evaluateTopicPriority } from '@/utils/priorityEngine';
import { isRevisionDue } from '@/utils/revisionScheduler';

function formatTimeFromMinutes(totalMinutes) {
  const wrapped = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function parseStartTimeToMinutes(startTime = '18:00') {
  const [h, m] = String(startTime || '18:00')
    .split(':')
    .map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 18 * 60;
  return h * 60 + m;
}

/**
 * Rule-based Smart Study Plan Generator.
 * Prioritizes subjects and topics using exam proximity, syllabus gaps,
 * revision needs, due tasks, and available study minutes.
 */
export function generateSmartStudyPlan({
  subjects = [],
  exams = [],
  tasks = [],
  existingSessions = [],
  targetDate = toLocalDateString(new Date()),
  availableMinutes = 150,
  startTime = '18:00',
  weeklyGoalHours = 18,
  energyLevel = 'Medium',
} = {}) {
  const budget = Math.max(25, Number(availableMinutes || 150));
  const dailyAvailableHours = Number((weeklyGoalHours / 7).toFixed(1));
  const allTopicsFlat = subjects.flatMap((s) =>
    (s.units || []).flatMap((u) => u.topics || [])
  );
  const paceProfile = computeStudentPaceProfile(existingSessions, allTopicsFlat);
  const incompleteTopicTitlesSet = new Set(
    allTopicsFlat
      .filter((t) => t.status !== 'Completed')
      .map((t) => String(t.title || '').trim().toLowerCase())
      .filter(Boolean)
  );

  // Track topics and notes already scheduled on targetDate so we avoid duplicates
  const existingOnDate = existingSessions.filter(
    (s) => s.session_date === targetDate && s.status !== 'Missed'
  );
  const scheduledTopicIds = new Set(
    existingOnDate.map((s) => s.topic_id).filter(Boolean)
  );
  const scheduledNotes = new Set(
    existingOnDate
      .map((s) => (s.notes || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const subjectById = {};
  const candidates = [];

  for (const subject of subjects) {
    const units = [...(subject.units || [])].sort(
      (a, b) => (a.unit_number || 0) - (b.unit_number || 0)
    );
    const allTopics = units.flatMap((u) => u.topics || []);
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

    const upcomingExam = exams
      .filter((e) => e.subject_id === subject.id)
      .map((e) => ({ ...e, days: getDaysRemaining(e.exam_date) }))
      .filter((e) => e.days !== null && e.days >= 0)
      .sort((a, b) => a.days - b.days)[0];

    const effectiveExamDate = upcomingExam?.exam_date || subject.exam_date || null;
    const daysRemaining = getDaysRemaining(effectiveExamDate);

    const priority = evaluateSubjectPriority(
      { ...subject, exam_date: effectiveExamDate },
      {
        completionPercentage,
        pendingTopics,
        totalTopics,
        revisionTopics,
        daysRemaining,
        units,
        remainingEstimatedMinutes,
        dailyAvailableHours,
      }
    );

    subjectById[subject.id] = { ...subject, priority, daysRemaining };

    const examTag =
      daysRemaining !== null && daysRemaining >= 0
        ? daysRemaining === 0
          ? 'Exam today'
          : daysRemaining === 1
            ? 'Exam tomorrow'
            : `Exam in ${daysRemaining} days`
        : 'Semester study';

    // Candidate topics from units (pending or due for spaced revision)
    for (const unit of units) {
      for (const topic of unit.topics || []) {
        if (topic.parent_topic_id) continue;
        const dueForSpacedRevision = isRevisionDue(topic, targetDate);
        if (topic.status === 'Completed' && !dueForSpacedRevision) continue;
        if (scheduledTopicIds.has(topic.id)) continue;

        const isRevision =
          topic.status === 'Needs Revision' || dueForSpacedRevision;

        const topicPriority = evaluateTopicPriority(topic, {
          subjectConfidence: subject.confidence_level ?? 3,
          subjectCompletionPct: completionPercentage,
          daysRemaining,
          examName: upcomingExam?.exam_name || subject.name,
          revisionDue: dueForSpacedRevision,
          incompleteTopicTitlesSet,
        });

        let itemWeight = Math.round(priority.score * 0.45 + topicPriority.score * 0.55);
        if (energyLevel === 'Low') {
          if (isRevision || topic.difficulty === 'Easy') itemWeight += 14;
          else if (topic.difficulty === 'Hard' && !isRevision) itemWeight -= 12;
        } else if (energyLevel === 'High') {
          if (topic.difficulty === 'Hard' || !isRevision) itemWeight += 10;
        }

        const { estimatedMinutes: duration } = estimateAdaptiveTopicMinutes(topic, {
          paceMultiplier: paceProfile.paceMultiplier,
          energyLevel,
          daysRemaining,
        });

        const statusDetail =
          topic.status === 'Needs Revision'
            ? 'Needs Revision'
            : dueForSpacedRevision
              ? 'Spaced revision due'
              : topicPriority.reasons.find(
                  (r) =>
                    !r.startsWith('Upcoming exam') && !r.includes('exam is ')
                ) || topicPriority.primaryReason;

        candidates.push({
          key: `topic-${topic.id}`,
          subject_id: subject.id,
          subjectName: subject.name,
          subjectColor: subject.color || '#2563EB',
          topic_id: topic.id,
          title: topic.title,
          unitLabel: `Unit ${unit.unit_number}`,
          session_type: isRevision ? 'Revision' : 'Study',
          priority: topicPriority.level,
          duration,
          weight: itemWeight,
          reason: `${topicPriority.level} priority · ${examTag} · ${statusDetail}`,
        });
      }
    }
  }

  // Candidate tasks (Practice Questions / Mock Tests / Assignments due soon)
  for (const task of tasks) {
    if (task.status === 'Completed') continue;
    if (task.topic_id && scheduledTopicIds.has(task.topic_id)) continue;
    if (scheduledNotes.has(task.title.trim().toLowerCase())) continue;

    const subj = subjectById[task.subject_id];
    const daysToDue = getDaysRemaining(task.due_date);
    const urgencyBonus =
      daysToDue !== null && daysToDue <= 2
        ? 18
        : daysToDue !== null && daysToDue <= 5
          ? 10
          : 0;
    const priorityBonus =
      task.priority === 'Critical'
        ? 25
        : task.priority === 'High'
          ? 15
          : task.priority === 'Medium'
            ? 8
            : 2;

    const baseScore = subj?.priority?.score ?? 40;
    const sessionType =
      task.task_type === 'Mock Test' || task.task_type === 'Practice Questions'
        ? 'Practice'
        : task.task_type === 'Revision'
          ? 'Revision'
          : 'Study';

    const duration = Math.min(
      60,
      Math.max(25, Number(task.estimated_duration || 35))
    );

    candidates.push({
      key: `task-${task.id}`,
      subject_id: task.subject_id || null,
      subjectName: subj?.name || 'General Study',
      subjectColor: subj?.color || '#2563EB',
      topic_id: task.topic_id || null,
      title: task.title,
      unitLabel: task.task_type,
      session_type: sessionType,
      priority: task.priority || subj?.priority?.level || 'Medium',
      duration,
      weight: baseScore + urgencyBonus + priorityBonus,
      reason: `${task.priority || 'Medium'} priority ${task.task_type.toLowerCase()}${
        daysToDue !== null
          ? daysToDue < 0
            ? ' · Overdue'
            : daysToDue === 0
              ? ' · Due today'
              : ` · Due in ${daysToDue} day${daysToDue === 1 ? '' : 's'}`
          : ''
      }`,
    });
  }

  // Sort candidates highest weight first
  const sorted = [...candidates].sort((a, b) => b.weight - a.weight);

  // Allocate within availableMinutes while rotating subjects if >1 subject exists
  const selected = [];
  const countBySubject = {};
  let usedMinutes = 0;
  let cursorClock = parseStartTimeToMinutes(startTime);

  const pickNextIndex = (remainingPool) => {
    // Prefer a candidate whose subject has < 2 blocks already today when alternatives exist
    const balancedIdx = remainingPool.findIndex(
      (item) => (countBySubject[item.subject_id || 'general'] || 0) < 2
    );
    return balancedIdx !== -1 ? balancedIdx : 0;
  };

  const pool = [...sorted];
  while (pool.length > 0 && usedMinutes + 25 <= budget) {
    const idx = pickNextIndex(pool);
    const item = pool.splice(idx, 1)[0];
    const remainingBudget = budget - usedMinutes;
    const allocatedDuration =
      item.duration <= remainingBudget ? item.duration : remainingBudget;

    if (allocatedDuration < 25) continue;

    selected.push({
      ...item,
      duration: allocatedDuration,
      session_date: targetDate,
      start_time: formatTimeFromMinutes(cursorClock),
      notes: item.title,
      selected: true,
    });

    const subjKey = item.subject_id || 'general';
    countBySubject[subjKey] = (countBySubject[subjKey] || 0) + 1;
    usedMinutes += allocatedDuration;
    cursorClock += allocatedDuration + 5; // 5-min transition buffer
  }

  return {
    blocks: selected,
    totalMinutes: usedMinutes,
    remainingBudgetMinutes: Math.max(0, budget - usedMinutes),
  };
}

/**
 * Generates a balanced multi-day study + revision schedule across available days
 * of the week while respecting daily caps and existing sessions.
 */
export function generateMultiDayStudyPlan({
  subjects = [],
  exams = [],
  tasks = [],
  existingSessions = [],
  startDate = toLocalDateString(new Date()),
  horizonDays = 7,
  dailyMinutes = 120,
  availableWeekdays = [0, 1, 2, 3, 4, 5, 6],
  startTime = '18:00',
  energyLevel = 'Medium',
} = {}) {
  const base = parseLocalDate(startDate) || new Date();
  base.setHours(0, 0, 0, 0);

  const safeHorizon = Math.max(1, Math.min(21, Number(horizonDays || 7)));
  const weekdaySet = new Set(
    Array.isArray(availableWeekdays) && availableWeekdays.length > 0
      ? availableWeekdays.map(Number)
      : [0, 1, 2, 3, 4, 5, 6]
  );

  const simulatedSessions = [...existingSessions];
  const days = [];
  const allBlocks = [];

  for (let i = 0; i < safeHorizon; i += 1) {
    const dayObj = new Date(base);
    dayObj.setDate(base.getDate() + i);
    if (!weekdaySet.has(dayObj.getDay())) continue;

    const dateStr = toLocalDateString(dayObj);
    const existingUsedOnDay = simulatedSessions
      .filter((s) => s.session_date === dateStr && s.status !== 'Missed')
      .reduce((sum, s) => sum + Number(s.duration || 0), 0);

    const remainingDailyCap = Math.max(0, Number(dailyMinutes || 120) - existingUsedOnDay);
    if (remainingDailyCap < 25) continue;

    const dayPlan = generateSmartStudyPlan({
      subjects,
      exams,
      tasks,
      existingSessions: simulatedSessions,
      targetDate: dateStr,
      availableMinutes: remainingDailyCap,
      startTime,
      energyLevel,
    });

    if (dayPlan.blocks.length > 0) {
      days.push({
        dateStr,
        totalMinutes: dayPlan.totalMinutes,
        blocks: dayPlan.blocks,
      });
      for (const block of dayPlan.blocks) {
        allBlocks.push(block);
        simulatedSessions.push(block);
      }
    }
  }

  return {
    days,
    blocks: allBlocks,
    totalMinutes: allBlocks.reduce((sum, b) => sum + Number(b.duration || 0), 0),
  };
}
