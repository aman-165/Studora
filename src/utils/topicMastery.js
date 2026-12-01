import { toLocalDateString } from '@/utils/dateUtils';

export const CONFIDENCE_LABELS = {
  1: '1 · Very Weak',
  2: '2 · Weak',
  3: '3 · Average',
  4: '4 · Good',
  5: '5 · Excellent',
};

export function getMasteryBadgeVariant(tier) {
  switch (tier) {
    case 'Mastered':
      return 'success';
    case 'Revising':
      return 'warning';
    case 'Practicing':
    case 'Learning':
      return 'accent';
    default:
      return 'neutral';
  }
}

function diffDaysBetween(olderIso, todayStr) {
  if (!olderIso) return null;
  const datePart = String(olderIso).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return null;
  const [y1, m1, d1] = datePart.split('-').map(Number);
  const [y2, m2, d2] = todayStr.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates true topic mastery independently from simple checkbox completion.
 * Distinguishes: Not Started, Learning, Practicing, Revising, Mastered.
 */
export function evaluateTopicMastery(
  topic,
  {
    subjectConfidence = 3,
    todayStr = toLocalDateString(new Date()),
  } = {}
) {
  if (!topic) {
    return {
      tier: 'Not Started',
      score: 0,
      badgeVariant: 'neutral',
      confidence: Number(subjectConfidence || 3),
      daysSinceReview: null,
      isDecaying: false,
      decayReason: null,
    };
  }

  const confidence = Math.min(
    5,
    Math.max(
      1,
      Number(topic.confidence_rating ?? subjectConfidence ?? 3)
    )
  );
  const stage = Math.max(0, Number(topic.revision_stage || 0));
  const status = topic.status || 'Not Started';

  const anchorIso =
    topic.last_revised_at || topic.completed_at || topic.updated_at || null;
  const daysSinceReview = diffDaysBetween(anchorIso, todayStr);

  // Decay threshold tightens for difficult or low-confidence topics.
  let decayThreshold = 12;
  if (topic.difficulty === 'Hard') decayThreshold -= 3;
  if (confidence <= 2) decayThreshold = 5;
  else if (confidence === 3) decayThreshold -= 2;

  const isRevisionOverdue = Boolean(
    status === 'Completed' &&
      topic.next_revision_date &&
      topic.next_revision_date < todayStr
  );
  const overdueDays = topic.next_revision_date
    ? diffDaysBetween(topic.next_revision_date, todayStr)
    : null;

  let isDecaying = false;
  let decayReason = null;

  if (status === 'Completed') {
    if (confidence <= 2) {
      isDecaying = true;
      decayReason = `Marked complete with low confidence (${confidence}/5)`;
    } else if (isRevisionOverdue && overdueDays >= 2) {
      isDecaying = true;
      decayReason = `Scheduled revision overdue by ${overdueDays} days`;
    } else if (
      daysSinceReview !== null &&
      daysSinceReview >= decayThreshold &&
      (!topic.next_revision_date || topic.next_revision_date <= todayStr)
    ) {
      isDecaying = true;
      decayReason = `Not reviewed in ${daysSinceReview} days`;
    }
  }

  if (status === 'Not Started' && stage === 0) {
    return {
      tier: 'Not Started',
      score: 0,
      badgeVariant: 'neutral',
      confidence,
      daysSinceReview,
      isDecaying: false,
      decayReason: null,
    };
  }

  let score = 20;
  if (status === 'In Progress') {
    score = 22 + confidence * 4;
  } else if (status === 'Needs Revision') {
    score = 35 + Math.min(20, stage * 6) + confidence * 3;
  } else if (status === 'Completed') {
    score = 50 + confidence * 6 + Math.min(20, stage * 7);
    if (typeof topic.recall_accuracy === 'number') {
      const recallBoost = Math.round(((topic.recall_accuracy - 60) / 40) * 10);
      score += recallBoost;
    }
    if (isDecaying) {
      score = Math.max(40, score - 18);
    }
  }
  score = Math.min(100, Math.max(0, Math.round(score)));

  let tier = 'Learning';
  if (
    status === 'Completed' &&
    confidence >= 4 &&
    (topic.recall_accuracy === null ||
      topic.recall_accuracy === undefined ||
      topic.recall_accuracy >= 70) &&
    (stage >= 2 || (daysSinceReview !== null && daysSinceReview <= 3)) &&
    !isDecaying
  ) {
    tier = 'Mastered';
  } else if (status === 'Needs Revision' || isDecaying || stage >= 1) {
    tier = 'Revising';
  } else if (status === 'Completed' && confidence >= 3) {
    tier = 'Practicing';
  } else if (status === 'In Progress' || status === 'Completed') {
    tier = 'Learning';
  }

  return {
    tier,
    score,
    badgeVariant: getMasteryBadgeVariant(tier),
    confidence,
    daysSinceReview,
    isDecaying,
    decayReason,
  };
}

/**
 * Finds topics across all subjects at risk of being forgotten before exams.
 */
export function detectForgottenTopics(
  subjects = [],
  { todayStr = toLocalDateString(new Date()) } = {}
) {
  const forgotten = [];

  for (const subject of subjects) {
    for (const unit of subject.units || []) {
      for (const topic of unit.topics || []) {
        const mastery =
          topic.mastery ||
          evaluateTopicMastery(topic, {
            subjectConfidence: subject.confidence_level,
            todayStr,
          });

        if (mastery.isDecaying) {
          forgotten.push({
            ...topic,
            mastery,
            subjectId: subject.id,
            subjectName: subject.name,
            subjectColor: subject.color || '#2563EB',
            unitNumber: unit.unit_number,
            examDate: subject.effectiveExamDate || subject.exam_date || null,
          });
        }
      }
    }
  }

  forgotten.sort((a, b) => a.mastery.score - b.mastery.score);
  return forgotten;
}
