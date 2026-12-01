import { describe, expect, it } from 'vitest';
import { buildSuggestedTasksForTopics } from '@/utils/academic/taskTemplates';

describe('buildSuggestedTasksForTopics', () => {
  it('generates topic-type tailored tasks for Numerical and Programming topics', () => {
    const tasks = buildSuggestedTasksForTopics(
      [
        {
          id: 't1',
          title: 'Banker Algorithm',
          topic_type: 'Numerical',
          difficulty: 'Hard',
          estimated_duration: 60,
        },
        {
          id: 't2',
          title: 'Semaphore Mutex',
          topic_type: 'Programming',
          difficulty: 'Medium',
          estimated_duration: 45,
        },
      ],
      { subjectId: 's1' }
    );

    expect(tasks.some((t) => t.title.includes('Master formulas'))).toBe(true);
    expect(tasks.some((t) => t.title.includes('Implement & trace code'))).toBe(true);
    expect(tasks.every((t) => t.priority === 'High' || t.priority === 'Medium')).toBe(
      true
    );
  });

  it('skips child subtopics to avoid generating redundant tasks', () => {
    const tasks = buildSuggestedTasksForTopics([
      { id: 't1', title: 'Scheduling', topic_type: 'Theory' },
      {
        id: 'sub1',
        parent_topic_id: 't1',
        title: 'Round Robin Quantum',
        topic_type: 'Theory',
      },
    ]);

    expect(tasks.every((t) => t.topic_id === 't1')).toBe(true);
  });
});
