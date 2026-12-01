import { describe, expect, it } from 'vitest';
import {
  buildLocalQuizQuestions,
  evaluateQuizAttempt,
} from '@/utils/academic/quizEngine';

describe('quizEngine', () => {
  it('generates AI-tagged MCQ practice questions scoped across topics', () => {
    const questions = buildLocalQuizQuestions({
      topics: [
        {
          id: 't1',
          title: 'Deadlocks',
          topic_type: 'Theory',
          difficulty: 'Hard',
          subtopics: ['Banker Algorithm', 'Resource Allocation Graph'],
        },
        {
          id: 't2',
          title: 'Paging',
          topic_type: 'Numerical',
          difficulty: 'Medium',
          learning_objectives: ['Compute effective memory access time with TLB'],
        },
      ],
      count: 4,
    });

    expect(questions).toHaveLength(4);
    expect(questions.every((q) => q.provenance === 'ai_generated')).toBe(true);
    expect(questions.every((q) => q.options.length === 4)).toBe(true);
  });

  it('flags weak topics as Needs Revision and accelerates next revision date on low scores', () => {
    const questions = [
      { id: 'q1', topic_id: 't1', topic_title: 'Deadlocks', correct_index: 1 },
      { id: 'q2', topic_id: 't1', topic_title: 'Deadlocks', correct_index: 0 },
      { id: 'q3', topic_id: 't2', topic_title: 'Paging', correct_index: 2 },
    ];

    const evaluation = evaluateQuizAttempt({
      questions,
      selectedAnswers: {
        q1: 0, // wrong
        q2: 2, // wrong -> 0% on t1!
        q3: 2, // right -> 100% on t2!
      },
      topicsById: {
        t1: { id: 't1', title: 'Deadlocks', difficulty: 'Hard', revision_stage: 2 },
        t2: { id: 't2', title: 'Paging', difficulty: 'Medium', revision_stage: 0 },
      },
      baseDate: new Date(2026, 10, 29, 10, 0, 0),
    });

    expect(evaluation.scorePct).toBe(33);
    expect(evaluation.weakTopics).toHaveLength(1);
    expect(evaluation.weakTopics[0].topicId).toBe('t1');
    expect(evaluation.weakTopics[0].needsRevisionFlag).toBe(true);
    expect(evaluation.weakTopics[0].nextRevisionDate).toBe('2026-11-30');
  });
});
