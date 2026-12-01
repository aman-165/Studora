import { describe, expect, it } from 'vitest';
import {
  buildLocalPracticeQuestions,
  extractQuestionsDeterministically,
} from '@/utils/academic/questionExtractor';

describe('questionExtractor & provenance separation', () => {
  it('extracts exam questions with marks, type, and topic matching tagged strictly as extracted', () => {
    const paper = `
      Q1. Calculate the average waiting time using Round Robin CPU Scheduling. (10 marks)
      2. Explain the Producer-Consumer problem with semaphores. [5M]
    `;

    const questions = extractQuestionsDeterministically(paper, {
      subjectId: 's1',
      sourceLabel: 'OS Fall 2025 Midterm',
      units: [
        {
          id: 'u1',
          unit_number: 1,
          topics: [
            { id: 't1', title: 'CPU Scheduling' },
            { id: 't2', title: 'Semaphores & Synchronization' },
          ],
        },
      ],
    });

    expect(questions).toHaveLength(2);
    expect(questions[0].source_type).toBe('extracted');
    expect(questions[0].question_type).toBe('Numerical');
    expect(questions[0].marks).toBe(10);
    expect(questions[0].topic_id).toBe('t1');
    expect(questions[1].topic_id).toBe('t2');
    expect(questions[1].source_reference).toBe('OS Fall 2025 Midterm');
  });

  it('tags generated practice questions clearly as ai_generated with disclaimer', () => {
    const generated = buildLocalPracticeQuestions({
      topic: {
        id: 't1',
        title: 'Paging & Page Faults',
        topic_type: 'Numerical',
        difficulty: 'Hard',
      },
      subjectId: 's1',
      subjectName: 'Operating Systems',
      count: 3,
    });

    expect(generated).toHaveLength(3);
    expect(generated.every((q) => q.source_type === 'ai_generated')).toBe(true);
    expect(generated[0].source_reference.toLowerCase()).toContain('not an official exam');
  });

  it('extracts un-numbered question-mark prompts as fallback for informal papers', () => {
    const informal = `Explain Thrashing in Virtual Memory? Compare FIFO vs LRU page replacement?`;
    const list = extractQuestionsDeterministically(informal, { subjectId: 's1' });
    expect(list).toHaveLength(2);
    expect(list[0].source_type).toBe('extracted');
  });
});
