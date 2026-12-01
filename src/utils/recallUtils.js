export const QUESTION_TYPES = [
  'Short Answer',
  'Long Answer',
  'MCQ',
  'Numerical',
  'Practical',
  'Important Exam Question',
];

export const QUESTION_SOURCE_TYPES = ['manual', 'extracted', 'ai_generated'];

/**
 * Summarizes an active recall practice pass and maps accuracy to a 1-5 confidence rating.
 */
export function computeRecallSessionStats(responses = []) {
  const valid = responses.filter(
    (r) => typeof r?.recalled === 'boolean'
  );
  const totalAnswered = valid.length;
  if (totalAnswered === 0) {
    return {
      totalAnswered: 0,
      recalledCount: 0,
      missedCount: 0,
      recallAccuracy: null,
      suggestedConfidence: 3,
    };
  }

  const recalledCount = valid.filter((r) => r.recalled).length;
  const missedCount = totalAnswered - recalledCount;
  const recallAccuracy = Math.round((recalledCount / totalAnswered) * 100);

  let suggestedConfidence = 3;
  if (recallAccuracy >= 90) suggestedConfidence = 5;
  else if (recallAccuracy >= 75) suggestedConfidence = 4;
  else if (recallAccuracy >= 50) suggestedConfidence = 3;
  else if (recallAccuracy >= 30) suggestedConfidence = 2;
  else suggestedConfidence = 1;

  return {
    totalAnswered,
    recalledCount,
    missedCount,
    recallAccuracy,
    suggestedConfidence,
  };
}

export function validateQuestionPayload(payload = {}) {
  const questionText = String(payload.question_text || '').trim();
  if (!questionText) {
    throw new Error('Question prompt is required.');
  }
  if (!payload.subject_id) {
    throw new Error('Subject is required for a question.');
  }

  const questionType = QUESTION_TYPES.includes(payload.question_type)
    ? payload.question_type
    : 'Short Answer';
  const difficulty = ['Easy', 'Medium', 'Hard'].includes(payload.difficulty)
    ? payload.difficulty
    : 'Medium';
  const rawMarks = Number(payload.marks ?? 5);
  if (!Number.isFinite(rawMarks) || rawMarks < 1 || rawMarks > 100) {
    throw new Error('Marks must be between 1 and 100.');
  }

  const sourceType = QUESTION_SOURCE_TYPES.includes(payload.source_type)
    ? payload.source_type
    : 'manual';

  return {
    subject_id: payload.subject_id,
    unit_id: payload.unit_id || null,
    topic_id: payload.topic_id || null,
    question_text: questionText.slice(0, 2000),
    answer_text: String(payload.answer_text || '').trim().slice(0, 4000),
    question_type: questionType,
    difficulty,
    marks: Math.round(rawMarks),
    tags: String(payload.tags || '').trim().slice(0, 200),
    source_type: sourceType,
    source_reference: String(payload.source_reference || '').trim().slice(0, 240),
    source_document_id: payload.source_document_id || null,
  };
}
