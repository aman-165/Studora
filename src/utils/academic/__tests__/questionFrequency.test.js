import { describe, expect, it } from 'vitest';
import {
  analyzeQuestionBankFrequency,
  buildCustomPracticeTest,
} from '../questionFrequency';

describe('questionFrequency', () => {
  it('detects recurring questions across papers and ranks high-yield topics', () => {
    const topics = [
      { id: 't1', title: 'Deadlocks' },
      { id: 't2', title: 'Paging' },
    ];
    const questions = [
      {
        id: 'q1',
        topic_id: 't1',
        question_text: 'Explain Banker algorithm for deadlock avoidance with an example.',
        marks: 10,
        source_type: 'extracted',
        source_reference: '2024 Endsem',
      },
      {
        id: 'q2',
        topic_id: 't1',
        question_text: 'Describe Banker algorithm for deadlock avoidance using example.',
        marks: 8,
        source_type: 'extracted',
        source_reference: '2025 Midterm',
      },
      {
        id: 'q3',
        topic_id: 't2',
        question_text: 'Define demand paging and page fault.',
        marks: 5,
        source_type: 'ai_generated',
      },
    ];

    const report = analyzeQuestionBankFrequency(questions, topics);
    expect(report.totalQuestions).toBe(3);
    expect(report.extractedCount).toBe(2);
    expect(report.aiGeneratedCount).toBe(1);
    expect(report.recurringCount).toBe(1);
    expect(report.recurringClusters[0].occurrenceCount).toBe(2);
    expect(report.highYieldTopics[0].topicId).toBe('t1');
    expect(report.highYieldTopics[0].totalMarks).toBe(18);
  });

  it('assembles a prioritized custom practice test favoring recurring and weak items', () => {
    const questions = [
      { id: 'q1', topic_id: 't1', question_text: 'Deadlock conditions list', marks: 5, practice_count: 2, correct_count: 2 },
      { id: 'q2', topic_id: 't1', question_text: 'List deadlock conditions', marks: 5, practice_count: 1, correct_count: 1 },
      { id: 'q3', topic_id: 't2', question_text: 'Thrashing cause and fix', marks: 10, practice_count: 3, correct_count: 0 },
    ];

    const test = buildCustomPracticeTest(questions, { count: 2, prioritizeRecurring: true });
    expect(test.questions).toHaveLength(2);
    expect(test.totalMarks).toBe(10);
    expect(test.recommendedMinutes).toBeGreaterThanOrEqual(10);
  });
});
