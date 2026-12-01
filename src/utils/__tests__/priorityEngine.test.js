import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  evaluateSubjectPriority,
  getPriorityBadgeVariant,
} from '@/utils/priorityEngine';

describe('evaluateSubjectPriority', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 10, 0, 0)); // 2026-11-28
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('classifies urgent incomplete hard subject as Critical and names units to study/revise', () => {
    const result = evaluateSubjectPriority(
      {
        name: 'Machine Learning',
        difficulty: 'Hard',
        confidence_level: 2,
        exam_date: '2026-12-02', // 4 days left
      },
      {
        completionPercentage: 35,
        pendingTopics: 6,
        totalTopics: 10,
        revisionTopics: 1,
        remainingEstimatedMinutes: 240,
        dailyAvailableHours: 2.5,
        units: [
          {
            id: 'u1',
            unit_number: 1,
            title: 'Linear Models',
            topics: [{ id: 't1', status: 'Needs Revision' }],
          },
          {
            id: 'u3',
            unit_number: 3,
            title: 'Support Vector Machines',
            topics: [{ id: 't2', status: 'Not Started' }],
          },
        ],
      }
    );

    expect(result.level).toBe('Critical');
    expect(result.headline).toBe('CRITICAL PRIORITY');
    expect(result.daysRemaining).toBe(4);
    expect(result.warningMessage).toContain('Machine Learning');
    expect(result.warningMessage).toContain('in 4 days');
    expect(result.warningMessage).toContain('65%');
    expect(result.recommendation).toBe(
      'Study Unit 3 today and revise Unit 1 tomorrow.'
    );
  });

  it('classifies well-prepared easy subject with distant exam as Low priority', () => {
    const result = evaluateSubjectPriority(
      {
        name: 'Communication Skills',
        difficulty: 'Easy',
        confidence_level: 5,
        exam_date: '2027-01-15',
      },
      {
        completionPercentage: 95,
        pendingTopics: 1,
        totalTopics: 20,
        revisionTopics: 0,
        remainingEstimatedMinutes: 20,
        dailyAvailableHours: 3,
        units: [
          {
            id: 'u4',
            unit_number: 4,
            title: 'Presentations',
            topics: [{ id: 't1', status: 'In Progress' }],
          },
        ],
      }
    );

    expect(result.level).toBe('Low');
    expect(result.score).toBeLessThan(28);
    expect(result.recommendation).toContain('Unit 4');
  });

  it('increases timeCrunchScore when required daily hours exceed available daily study time', () => {
    const lowWorkload = evaluateSubjectPriority(
      { name: 'Algo', difficulty: 'Medium', confidence_level: 3 },
      {
        completionPercentage: 50,
        pendingTopics: 2,
        totalTopics: 4,
        daysRemaining: 5,
        remainingEstimatedMinutes: 60, // 0.2h/day
        dailyAvailableHours: 2.5,
      }
    );

    const highWorkload = evaluateSubjectPriority(
      { name: 'Algo', difficulty: 'Medium', confidence_level: 3 },
      {
        completionPercentage: 50,
        pendingTopics: 2,
        totalTopics: 4,
        daysRemaining: 5,
        remainingEstimatedMinutes: 1200, // 4.0h/day > 2.5h/day
        dailyAvailableHours: 2.5,
      }
    );

    expect(highWorkload.breakdown.timeCrunchScore).toBe(12);
    expect(lowWorkload.breakdown.timeCrunchScore).toBe(0);
    expect(highWorkload.score).toBeGreaterThan(lowWorkload.score);
  });

  it('handles subjects with zero syllabus topics cleanly', () => {
    const result = evaluateSubjectPriority(
      { name: 'Operating Systems', difficulty: 'Medium', confidence_level: 3 },
      {
        completionPercentage: 0,
        pendingTopics: 0,
        totalTopics: 0,
        daysRemaining: null,
      }
    );

    expect(result.warningMessage).toContain('no syllabus topics tracked yet');
    expect(result.recommendation).toContain('Add syllabus units and topics');
  });

  it('maps priority levels to semantic badge variants', () => {
    expect(getPriorityBadgeVariant('Critical')).toBe('danger');
    expect(getPriorityBadgeVariant('High')).toBe('warning');
    expect(getPriorityBadgeVariant('Medium')).toBe('accent');
    expect(getPriorityBadgeVariant('Low')).toBe('neutral');
  });
});
