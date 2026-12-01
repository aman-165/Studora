import {
  computeStudentPaceProfile,
  estimateAdaptiveTopicMinutes,
} from '@/utils/academic/studyTimeCalibration';
import { getDaysRemaining, toLocalDateString } from '@/utils/dateUtils';
import { evaluateTopicPriority } from '@/utils/priorityEngine';
import { isRevisionDue } from '@/utils/revisionScheduler';

const DIFFICULTY_SCORE = {
  Hard: 10,
  Medium: 6,
  Easy: 3,
};

function getSnoozeStorageKey(userId) {
  return `exam-tracker-snoozed-recs-${userId || 'guest'}`;
}

function getFeedbackStorageKey(userId) {
  return `exam-tracker-rec-feedback-${userId || 'guest'}`;
}

export const RECOMMENDATION_FEEDBACK_OPTIONS = [
  { key: 'helpful', label: 'Helpful' },
  { key: 'too_difficult', label: 'Too difficult' },
  { key: 'too_much_time', label: 'Too much time' },
  { key: 'not_helpful', label: 'Not helpful' },
];

export function getRecommendationFeedbackMap(userId) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) {
    return {};
  }
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(getFeedbackStorageKey(userId)) || '{}'
    );
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function recordRecommendationFeedback(userId, candidateId, feedbackType) {
  if (
    typeof window === 'undefined' ||
    !window.localStorage ||
    !userId ||
    !candidateId ||
    !feedbackType
  ) {
    return {};
  }
  const current = getRecommendationFeedbackMap(userId);
  const next = {
    ...current,
    [candidateId]: {
      type: feedbackType,
      updatedAt: new Date().toISOString(),
    },
  };
  try {
    window.localStorage.setItem(getFeedbackStorageKey(userId), JSON.stringify(next));
  } catch {
    // Ignore storage quota issues.
  }
  return next;
}

export function getSnoozedRecommendationIds(
  userId,
  todayStr = toLocalDateString(new Date())
) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) {
    return [];
  }
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(getSnoozeStorageKey(userId)) || 'null'
    );
    if (!raw || raw.date !== todayStr || !Array.isArray(raw.ids)) {
      return [];
    }
    return raw.ids;
  } catch {
    return [];
  }
}

export function snoozeRecommendationId(
  userId,
  candidateId,
  todayStr = toLocalDateString(new Date())
) {
  if (
    typeof window === 'undefined' ||
    !window.localStorage ||
    !userId ||
    !candidateId
  ) {
    return [];
  }
  const existing = getSnoozedRecommendationIds(userId, todayStr);
  const next = Array.from(new Set([...existing, candidateId]));
  try {
    window.localStorage.setItem(
      getSnoozeStorageKey(userId),
      JSON.stringify({ date: todayStr, ids: next })
    );
  } catch {
    // Ignore storage quota issues.
  }
  return next;
}

function getPriorityLevel(score) {
  if (score >= 70) return 'Critical';
  if (score >= 48) return 'High';
  if (score >= 28) return 'Medium';
  return 'Low';
}

function computeRecommendedMinutes(topic, daysRemaining, energyLevel = 'Medium') {
  const base = Number(topic?.estimated_duration || 35);
  let factor = 1;
  if (topic?.difficulty === 'Hard') factor += 0.15;
  if (daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 4) {
    factor += 0.1;
  }
  if (energyLevel === 'Low') factor *= 0.75;
  else if (energyLevel === 'High') factor *= 1.15;

  const rounded = Math.round((base * factor) / 5) * 5;
  if (energyLevel === 'Low') return Math.max(15, Math.min(35, rounded));
  return Math.max(20, Math.min(60, rounded));
}

/**
 * Ranks every actionable topic, due revision, or unpopulated subject
 * to answer "What should I study right now?" with transparent reasons.
 */
export function generateStudyRecommendations({
  subjects = [],
  exams = [],
  tasks = [],
  sessions = [],
  todayStr = toLocalDateString(new Date()),
  snoozedIds = [],
  energyLevel = 'Medium',
  feedbackMap = {},
} = {}) {
  const snoozedSet = new Set(snoozedIds);
  const allFlattenedTopics = subjects.flatMap((s) =>
    (s.units || []).flatMap((u) => u.topics || [])
  );
  const paceProfile = computeStudentPaceProfile(sessions, allFlattenedTopics);
  const incompleteTopicTitlesSet = new Set(
    allFlattenedTopics
      .filter((t) => t.status !== 'Completed')
      .map((t) => String(t.title || '').trim().toLowerCase())
      .filter(Boolean)
  );

  // Map earliest upcoming exam per subject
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

  // Track active task urgency per topic or subject
  const openTasksByTopic = {};
  const openTasksBySubject = {};
  for (const task of tasks) {
    if (task.status === 'Completed') continue;
    const isOverdue = Boolean(task.due_date && task.due_date <= todayStr);
    const weight = isOverdue || task.priority === 'Critical' ? 2 : 1;
    if (task.topic_id) {
      openTasksByTopic[task.topic_id] = Math.max(
        openTasksByTopic[task.topic_id] || 0,
        weight
      );
    }
    if (task.subject_id) {
      openTasksBySubject[task.subject_id] = Math.max(
        openTasksBySubject[task.subject_id] || 0,
        weight
      );
    }
  }

  const candidates = [];

  for (const subject of subjects) {
    const units = [...(subject.units || [])].sort(
      (a, b) => (a.unit_number || 0) - (b.unit_number || 0)
    );
    const allTopics = units.flatMap((u) => u.topics || []);

    const exam = nearestExamBySubject[subject.id] || null;
    const daysRemaining =
      exam?.daysRemaining !== undefined
        ? exam.daysRemaining
        : getDaysRemaining(subject.exam_date);

    let examScore = 4;
    let examReason = null;
    if (daysRemaining !== null && daysRemaining >= 0) {
      if (daysRemaining <= 2) examScore = 35;
      else if (daysRemaining <= 5) examScore = 30;
      else if (daysRemaining <= 10) examScore = 22;
      else if (daysRemaining <= 21) examScore = 14;
      else examScore = 6;

      examReason =
        daysRemaining === 0
          ? `${exam?.exam_name || subject.name} exam is today`
          : daysRemaining === 1
            ? `${exam?.exam_name || subject.name} exam is tomorrow`
            : `Upcoming exam in ${daysRemaining} days`;
    }

    const completion =
      allTopics.length > 0
        ? Math.round(
            (allTopics.filter((t) => t.status === 'Completed').length /
              allTopics.length) *
              100
          )
        : Number(subject.completionPercentage ?? 0);

    if (allTopics.length === 0) {
      const setupId = `subject-setup:${subject.id}`;
      if (snoozedSet.has(setupId)) continue;

      const score = Math.min(100, examScore + 18);
      const reasons = [
        examReason,
        'No syllabus topics added yet — break this subject into units & topics',
      ].filter(Boolean);

      candidates.push({
        id: setupId,
        kind: 'subject_setup',
        subjectId: subject.id,
        subjectName: subject.name,
        subjectColor: subject.color || '#2563EB',
        unitId: null,
        unitNumber: null,
        unitTitle: '',
        topicId: null,
        topicTitle: `Add syllabus topics for ${subject.name}`,
        currentStatus: 'Setup Needed',
        examName: exam?.exam_name || null,
        daysRemaining,
        recommendedMinutes: 20,
        priorityLevel: getPriorityLevel(score),
        score,
        reasons,
      });
      continue;
    }

    for (const unit of units) {
      for (const topic of unit.topics || []) {
        if (topic.parent_topic_id) continue;
        const revisionDue = isRevisionDue(topic, todayStr);
        if (topic.status === 'Completed' && !revisionDue) continue;

        const candidateId = `topic:${topic.id}`;
        if (snoozedSet.has(candidateId)) continue;

        const topicPriority = evaluateTopicPriority(topic, {
          subjectConfidence: subject.confidence_level ?? 3,
          subjectCompletionPct: completion,
          daysRemaining,
          examName: exam?.exam_name || subject.name,
          revisionDue,
          openTaskWeight:
            openTasksByTopic[topic.id] || (openTasksBySubject[subject.id] === 2 ? 1 : 0),
          incompleteTopicTitlesSet,
        });

        const reasons = [...topicPriority.reasons];
        if (completion < 50) {
          reasons.push(`Subject syllabus is only ${completion}% complete`);
        }

        const confidence = Number(
          topic.confidence_rating ?? subject.confidence_level ?? 3
        );
        let energyAdjustment = 0;
        if (energyLevel === 'Low') {
          if (revisionDue || topic.status === 'Needs Revision' || topic.difficulty === 'Easy') {
            energyAdjustment = 16;
            reasons.push('Matches Low Energy: concise review or lighter topic');
          } else if (topic.difficulty === 'Hard' && topic.status === 'Not Started') {
            energyAdjustment = -12;
          }
        } else if (energyLevel === 'High') {
          if (topic.difficulty === 'Hard' || (topic.status !== 'Completed' && confidence <= 2)) {
            energyAdjustment = 14;
            reasons.push('Matches High Energy: ideal for deep problem-solving');
          }
        }

        const userFeedback = feedbackMap?.[candidateId]?.type || null;
        let feedbackAdjustment = 0;
        if (userFeedback === 'helpful') feedbackAdjustment = 10;
        else if (userFeedback === 'not_helpful') feedbackAdjustment = -18;
        else if (userFeedback === 'too_difficult') {
          feedbackAdjustment = -12;
          reasons.push('Adjusted from feedback: marked challenging earlier');
        } else if (userFeedback === 'too_much_time') {
          feedbackAdjustment = -8;
          reasons.push('Shortened block based on your time feedback');
        }

        const score = Math.max(
          0,
          Math.min(100, topicPriority.score + energyAdjustment + feedbackAdjustment)
        );
        const { estimatedMinutes: rawEstimatedMinutes } = estimateAdaptiveTopicMinutes(topic, {
          paceMultiplier: paceProfile.paceMultiplier,
          energyLevel,
          daysRemaining,
        });
        const estimatedMinutes =
          userFeedback === 'too_much_time' || userFeedback === 'too_difficult'
            ? Math.min(25, rawEstimatedMinutes)
            : rawEstimatedMinutes;

        candidates.push({
          id: candidateId,
          kind: revisionDue ? 'revision' : 'topic',
          subjectId: subject.id,
          subjectName: subject.name,
          subjectColor: subject.color || '#2563EB',
          unitId: unit.id,
          unitNumber: unit.unit_number,
          unitTitle: unit.title || '',
          topicId: topic.id,
          topicTitle: topic.title,
          currentStatus: revisionDue ? 'Revision Due' : topic.status,
          revisionStage: topic.revision_stage || 0,
          examDate: exam?.exam_date || subject.exam_date || null,
          examName: exam?.exam_name || null,
          daysRemaining,
          recommendedMinutes: estimatedMinutes,
          priorityLevel: getPriorityLevel(score),
          score,
          reasons: reasons.slice(0, 4),
        });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  return {
    topRecommendation: candidates[0] || null,
    recommendations: candidates,
  };
}
