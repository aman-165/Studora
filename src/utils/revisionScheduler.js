import { parseLocalDate, toLocalDateString } from '@/utils/dateUtils';

export const DEFAULT_REVISION_INTERVALS = [1, 3, 7, 14];

/**
 * Computes the next spaced-repetition revision stage and due date.
 * Intervals default to [+1d, +3d, +7d, +14d] and clamp before examDate if earlier.
 */
export function computeNextRevisionPlan({
  currentStage = 0,
  confidenceRating = 3,
  examDate = null,
  intervals = DEFAULT_REVISION_INTERVALS,
  baseDate = new Date(),
} = {}) {
  const stage = Math.max(0, Number(currentStage || 0));
  const confidence = Math.min(5, Math.max(1, Number(confidenceRating || 3)));

  if (stage >= intervals.length && confidence >= 3) {
    return {
      nextStage: intervals.length,
      intervalDays: null,
      nextRevisionDate: null,
      completedCycle: true,
    };
  }

  const rawInterval =
    stage < intervals.length ? intervals[stage] : intervals[intervals.length - 1];

  // Low confidence (1-2/5) brings the next revision closer (max 3 days).
  const adjustedInterval =
    confidence <= 2 ? Math.min(rawInterval, 3) : rawInterval;

  const today = new Date(baseDate);
  today.setHours(0, 0, 0, 0);
  const todayStr = toLocalDateString(today);

  const scheduled = new Date(today);
  scheduled.setDate(today.getDate() + adjustedInterval);
  let nextRevisionDate = toLocalDateString(scheduled);

  // Clamp before examDate when an upcoming exam falls sooner than the interval.
  if (examDate && examDate >= todayStr && nextRevisionDate > examDate) {
    const examObj = parseLocalDate(examDate);
    if (examObj) {
      const dayBeforeExam = new Date(examObj);
      dayBeforeExam.setDate(examObj.getDate() - 1);
      const dayBeforeStr = toLocalDateString(dayBeforeExam);
      nextRevisionDate = dayBeforeStr >= todayStr ? dayBeforeStr : examDate;
    }
  }

  return {
    nextStage: Math.min(intervals.length, stage + 1),
    intervalDays: adjustedInterval,
    nextRevisionDate,
    completedCycle: false,
  };
}

export function isRevisionDue(topic, todayStr = toLocalDateString(new Date())) {
  if (!topic) return false;
  if (topic.status === 'Needs Revision') return true;
  return Boolean(
    topic.status === 'Completed' &&
      topic.next_revision_date &&
      topic.next_revision_date <= todayStr
  );
}
