import { describe, expect, it } from 'vitest';
import { calculateExamReadiness } from '@/utils/examReadiness';

describe('calculateExamReadiness', () => {
  it('scores a fully prepared subject with practice and high confidence as Exam Ready', () => {
    const result = calculateExamReadiness({
      totalTopics: 10,
      completedTopics: 10,
      revisionTopics: 0,
      confidenceLevel: 5,
      completedPracticeTasks: 2,
      studyHours: 6,
      daysRemaining: 5,
      units: [
        {
          id: 'u1',
          unit_number: 1,
          topics: [{ id: 't1', status: 'Completed' }],
        },
      ],
    });

    expect(result.readinessScore).toBe(100);
    expect(result.statusLabel).toBe('Exam Ready');
    expect(result.statusTone).toBe('success');
    expect(result.weaknesses).toEqual([]);
  });

  it('flags incomplete units, revision topics, and missing mock practice cleanly', () => {
    const result = calculateExamReadiness({
      totalTopics: 10,
      completedTopics: 6,
      revisionTopics: 4,
      confidenceLevel: 3,
      completedPracticeTasks: 0,
      studyHours: 2,
      daysRemaining: 7,
      units: [
        {
          id: 'u3',
          unit_number: 3,
          topics: [
            { id: 't1', status: 'Not Started' },
            { id: 't2', status: 'Needs Revision' },
          ],
        },
      ],
    });

    expect(result.readinessScore).toBeGreaterThanOrEqual(40);
    expect(result.readinessScore).toBeLessThan(60);
    expect(result.statusLabel).toBe('Needs Improvement');
    expect(result.weaknesses).toContain('Unit 3 incomplete (2 topics left)');
    expect(result.weaknesses).toContain('4 topics need revision');
    expect(result.weaknesses).toContain(
      'No practice questions or mock tests completed yet'
    );
    expect(result.recommendedAction).toContain('Complete Unit 3');
  });

  it('handles empty syllabus safely without NaN', () => {
    const result = calculateExamReadiness({
      totalTopics: 0,
      completedTopics: 0,
      revisionTopics: 0,
      confidenceLevel: 1,
    });

    expect(result.readinessScore).toBe(0);
    expect(result.statusLabel).toBe('At Risk');
    expect(result.weaknesses).toContain('No syllabus topics tracked yet');
  });
});
