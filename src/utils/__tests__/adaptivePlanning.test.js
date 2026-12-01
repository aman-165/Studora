import { describe, expect, it } from 'vitest';
import {
  computeStudentPaceProfile,
  estimateAdaptiveTopicMinutes,
} from '@/utils/academic/studyTimeCalibration';
import { evaluateTopicPriority } from '@/utils/priorityEngine';
import { generateMultiDayStudyPlan } from '@/utils/smartPlanner';

describe('AI-03 adaptive time calibration & topic priority', () => {
  it('calibrates student pace multiplier from actual vs estimated completed durations', () => {
    const profile = computeStudentPaceProfile(
      [
        { topic_id: 't1', duration: 60, completed: true, status: 'Completed' },
        { topic_id: 't2', duration: 50, completed: true, status: 'Completed' },
      ],
      [
        { id: 't1', estimated_duration: 40 },
        { id: 't2', estimated_duration: 40 },
      ]
    );

    expect(profile.sampleCount).toBe(2);
    expect(profile.paceMultiplier).toBe(1.38);

    const adapted = estimateAdaptiveTopicMinutes(
      { estimated_duration: 40, difficulty: 'Medium', topic_type: 'Theory' },
      { paceMultiplier: profile.paceMultiplier, energyLevel: 'Medium' }
    );
    expect(adapted.estimatedMinutes).toBeGreaterThan(40);
  });

  it('explains topic priority factors and flags pending prerequisites', () => {
    const priority = evaluateTopicPriority(
      {
        id: 't2',
        title: 'Dynamic Programming',
        status: 'Not Started',
        difficulty: 'Hard',
        importance: 'High Yield',
        confidence_rating: 2,
        recall_accuracy: 45,
        prerequisites: ['Recursion Basics'],
      },
      {
        daysRemaining: 4,
        examName: 'Algorithms',
        openTaskWeight: 2,
        incompleteTopicTitlesSet: new Set(['recursion basics']),
      }
    );

    expect(priority.level).toBe('Critical');
    expect(priority.reasons.some((r) => r.includes('Prerequisite'))).toBe(true);
    expect(priority.reasons.some((r) => r.includes('Recall accuracy'))).toBe(true);
  });

  it('distributes multi-day schedule respecting available weekdays and daily budget', () => {
    const plan = generateMultiDayStudyPlan({
      subjects: [
        {
          id: 's1',
          name: 'OS',
          units: [
            {
              id: 'u1',
              unit_number: 1,
              title: 'Processes',
              topics: [
                { id: 't1', title: 'Scheduling', estimated_duration: 40, status: 'Not Started' },
                { id: 't2', title: 'Deadlocks', estimated_duration: 40, status: 'Not Started' },
                { id: 't3', title: 'Paging', estimated_duration: 40, status: 'Not Started' },
              ],
            },
          ],
        },
      ],
      startDate: '2026-11-30', // Monday
      horizonDays: 5,
      dailyMinutes: 60,
      availableWeekdays: [1, 3, 5], // Mon, Wed, Fri
    });

    expect(plan.days.length).toBeGreaterThanOrEqual(2);
    expect(plan.days.every((d) => d.totalMinutes <= 60)).toBe(true);
  });
});
