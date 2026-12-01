import { describe, expect, it } from 'vitest';
import {
  computeRecallSessionStats,
  validateQuestionPayload,
} from '../recallUtils';

describe('recallUtils', () => {
  it('computes recall accuracy and suggested confidence rating cleanly', () => {
    expect(computeRecallSessionStats([])).toEqual({
      totalAnswered: 0,
      recalledCount: 0,
      missedCount: 0,
      recallAccuracy: null,
      suggestedConfidence: 3,
    });

    const strong = computeRecallSessionStats([
      { questionId: 'q1', recalled: true },
      { questionId: 'q2', recalled: true },
      { questionId: 'q3', recalled: true },
      { questionId: 'q4', recalled: true },
    ]);
    expect(strong.recallAccuracy).toBe(100);
    expect(strong.suggestedConfidence).toBe(5);

    const weak = computeRecallSessionStats([
      { questionId: 'q1', recalled: false },
      { questionId: 'q2', recalled: false },
      { questionId: 'q3', recalled: true },
    ]);
    expect(weak.recallAccuracy).toBe(33);
    expect(weak.suggestedConfidence).toBe(2);
  });

  it('validates and sanitizes question bank payloads', () => {
    expect(() => validateQuestionPayload({ subject_id: 's1', question_text: ' ' })).toThrow(
      /Question prompt is required/i
    );
    expect(() =>
      validateQuestionPayload({ subject_id: 's1', question_text: 'Define ACID', marks: 500 })
    ).toThrow(/between 1 and 100/i);

    const clean = validateQuestionPayload({
      subject_id: 's1',
      topic_id: 't1',
      question_text: '  Explain 3NF normalization  ',
      answer_text: '  Eliminates transitive dependencies  ',
      question_type: 'Important Exam Question',
      difficulty: 'Hard',
      marks: 10,
      tags: 'sql, schema',
    });
    expect(clean.question_text).toBe('Explain 3NF normalization');
    expect(clean.question_type).toBe('Important Exam Question');
    expect(clean.marks).toBe(10);
  });
});
