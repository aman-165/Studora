import { getDaysRemaining, parseLocalDate, toLocalDateString } from '@/utils/dateUtils';
import { evaluateTopicPriority } from '@/utils/priorityEngine';

function addDaysStr(dateStr, offset) {
  const d = parseLocalDate(dateStr) || new Date();
  d.setDate(d.getDate() + offset);
  return toLocalDateString(d);
}

/**
 * Collects weak topics across active subjects (Needs Revision, low confidence <= 2,
 * or recall/quiz accuracy < 65%) ranked by centralized topic priority.
 */
export function identifyWeakTopics({
  subjects = [],
  exams = [],
  tasks = [],
} = {}) {
  const nearestExamBySubject = {};
  for (const exam of exams) {
    const days = getDaysRemaining(exam.exam_date);
    if (days !== null && days >= 0) {
      const prev = nearestExamBySubject[exam.subject_id];
      if (!prev || exam.exam_date < prev.exam_date) {
        nearestExamBySubject[exam.subject_id] = { ...exam, daysRemaining: days };
      }
    }
  }

  const weakList = [];

  for (const subject of subjects) {
    if (subject.is_archived) continue;
    const exam = nearestExamBySubject[subject.id];
    const daysRemaining =
      exam?.daysRemaining !== undefined
        ? exam.daysRemaining
        : getDaysRemaining(subject.exam_date);

    for (const unit of subject.units || []) {
      for (const topic of unit.topics || []) {
        if (topic.parent_topic_id) continue;

        const hasLowRecall =
          topic.recall_accuracy !== null &&
          topic.recall_accuracy !== undefined &&
          Number(topic.recall_accuracy) < 65;
        const hasLowConfidence =
          topic.confidence_rating !== null &&
          topic.confidence_rating !== undefined &&
          Number(topic.confidence_rating) <= 2;
        const flaggedRevision = topic.status === 'Needs Revision';

        if (!hasLowRecall && !hasLowConfidence && !flaggedRevision) continue;

        const hasOpenTask = tasks.some(
          (t) => t.status !== 'Completed' && t.topic_id === topic.id
        );

        const priority = evaluateTopicPriority(topic, {
          subjectConfidence: subject.confidence_level ?? 3,
          subjectCompletionPct: subject.completionPercentage ?? 0,
          daysRemaining,
          examName: exam?.exam_name || subject.name,
          revisionDue: flaggedRevision,
          openTaskWeight: hasOpenTask ? 1 : 0,
        });

        const weaknessSignals = [];
        if (hasLowRecall) weaknessSignals.push(`${topic.recall_accuracy}% recall`);
        if (hasLowConfidence) weaknessSignals.push(`Conf ${topic.confidence_rating}/5`);
        if (flaggedRevision) weaknessSignals.push('Needs Revision');

        weakList.push({
          topicId: topic.id,
          topicTitle: topic.title,
          subjectId: subject.id,
          subjectName: subject.name,
          subjectColor: subject.color || '#2563EB',
          unitNumber: unit.unit_number,
          recallAccuracy: topic.recall_accuracy ?? null,
          confidenceRating: topic.confidence_rating ?? null,
          daysRemaining,
          priorityScore: priority.score,
          priorityLevel: priority.level,
          signalSummary: weaknessSignals.join(' · '),
        });
      }
    }
  }

  return weakList.sort((a, b) => b.priorityScore - a.priorityScore);
}

/**
 * Detects schedule drift triggers (missed sessions, low quiz/recall topics,
 * urgent unscheduled exams) and proposes non-destructive changes awaiting approval.
 */
export function analyzePlanAdaptation({
  subjects = [],
  exams = [],
  tasks = [],
  sessions = [],
  maxDailyMinutes = 240,
  preferredStartTime = '18:00',
  todayStr = toLocalDateString(new Date()),
} = {}) {
  const subjectById = {};
  for (const s of subjects) subjectById[s.id] = s;

  const missedSessions = sessions.filter(
    (s) =>
      !s.completed &&
      s.status !== 'Completed' &&
      (s.status === 'Missed' || (s.session_date && s.session_date < todayStr))
  );

  const upcomingSessions = sessions.filter(
    (s) =>
      !s.completed &&
      s.status !== 'Completed' &&
      s.session_date &&
      s.session_date >= todayStr
  );

  const scheduledTopicIds = new Set(
    upcomingSessions.map((s) => s.topic_id).filter(Boolean)
  );
  const scheduledSubjectIds = new Set(
    upcomingSessions.map((s) => s.subject_id).filter(Boolean)
  );

  const plannedMinutesByDay = {};
  for (const s of upcomingSessions) {
    plannedMinutesByDay[s.session_date] =
      (plannedMinutesByDay[s.session_date] || 0) + Number(s.duration || 0);
  }

  const findNextSlotDate = (durationNeeded = 35, startOffset = 0) => {
    for (let d = startOffset; d <= startOffset + 7; d += 1) {
      const candidateDate = addDaysStr(todayStr, d);
      const used = plannedMinutesByDay[candidateDate] || 0;
      if (used + durationNeeded <= maxDailyMinutes) {
        plannedMinutesByDay[candidateDate] = used + durationNeeded;
        return candidateDate;
      }
    }
    return addDaysStr(todayStr, startOffset);
  };

  const weakTopics = identifyWeakTopics({ subjects, exams, tasks });
  const triggers = [];
  const proposedChanges = [];

  // 1. Propose rescheduling missed / overdue sessions safely
  if (missedSessions.length > 0) {
    triggers.push(
      `${missedSessions.length} missed or past-due session${
        missedSessions.length === 1 ? '' : 's'
      }`
    );
    for (const s of missedSessions.slice(0, 5)) {
      const duration = Math.max(25, Number(s.duration || 40));
      const newDate = findNextSlotDate(duration, 0);
      const subj = subjectById[s.subject_id];
      proposedChanges.push({
        tempId: `adapt-resched-${s.id}`,
        action: 'reschedule',
        sessionId: s.id,
        subject_id: s.subject_id,
        subjectName: subj?.name || 'Study Session',
        topic_id: s.topic_id || null,
        title: s.notes || subj?.name || 'Catch-up Session',
        fromDate: s.session_date,
        toDate: newDate,
        startTime: s.start_time || preferredStartTime,
        duration,
        session_type: s.session_type || 'Study',
        priority: s.priority || 'High',
        reason: `Missed on ${s.session_date} -> move cleanly to ${newDate}`,
        selected: true,
      });
    }
  }

  // 2. Propose targeted reinforcement for unscheduled weak topics
  const unscheduledWeak = weakTopics.filter((w) => !scheduledTopicIds.has(w.topicId));
  if (unscheduledWeak.length > 0) {
    triggers.push(
      `${unscheduledWeak.length} weak/low-recall topic${
        unscheduledWeak.length === 1 ? '' : 's'
      } needing review`
    );
    for (const weak of unscheduledWeak.slice(0, 3)) {
      const duration = 30;
      const targetDate = findNextSlotDate(duration, 0);
      proposedChanges.push({
        tempId: `adapt-weak-${weak.topicId}`,
        action: 'insert',
        subject_id: weak.subjectId,
        subjectName: weak.subjectName,
        topic_id: weak.topicId,
        title: `Reinforce weak topic: ${weak.topicTitle}`,
        fromDate: null,
        toDate: targetDate,
        startTime: preferredStartTime,
        duration,
        session_type: 'Revision',
        priority: weak.priorityLevel === 'Critical' ? 'Critical' : 'High',
        reason: `${weak.signalSummary} — schedule targeted active recall`,
        selected: true,
      });
      scheduledTopicIds.add(weak.topicId);
    }
  }

  // 3. Detect urgent subjects (<= 14 days to exam) with zero upcoming sessions
  const unscheduledUrgentSubjects = subjects.filter(
    (s) =>
      !s.is_archived &&
      !scheduledSubjectIds.has(s.id) &&
      (s.pendingTopics ?? 0) > 0 &&
      s.effectiveExamDate &&
      getDaysRemaining(s.effectiveExamDate) !== null &&
      getDaysRemaining(s.effectiveExamDate) >= 0 &&
      getDaysRemaining(s.effectiveExamDate) <= 14
  );

  if (unscheduledUrgentSubjects.length > 0) {
    triggers.push(
      `${unscheduledUrgentSubjects.length} approaching exam subject(s) have no planned sessions`
    );
    for (const subj of unscheduledUrgentSubjects.slice(0, 2)) {
      const nextTopic = (subj.units || [])
        .flatMap((u) => u.topics || [])
        .find((t) => !t.parent_topic_id && t.status !== 'Completed');
      if (!nextTopic) continue;
      const duration = Math.min(60, Math.max(25, Number(nextTopic.estimated_duration || 40)));
      const targetDate = findNextSlotDate(duration, 1);
      proposedChanges.push({
        tempId: `adapt-urgent-${subj.id}`,
        action: 'insert',
        subject_id: subj.id,
        subjectName: subj.name,
        topic_id: nextTopic.id,
        title: `Catch-up: ${nextTopic.title}`,
        fromDate: null,
        toDate: targetDate,
        startTime: preferredStartTime,
        duration,
        session_type: 'Study',
        priority: 'Critical',
        reason: `${subj.name} exam within 14 days with 0 upcoming sessions`,
        selected: true,
      });
    }
  }

  return {
    needsAdaptation: proposedChanges.length > 0,
    triggers,
    weakTopics: weakTopics.slice(0, 6),
    proposedChanges,
  };
}
