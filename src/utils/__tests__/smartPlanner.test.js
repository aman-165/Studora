import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateSmartStudyPlan } from '@/utils/smartPlanner';

describe('generateSmartStudyPlan', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 9, 0, 0)); // 2026-11-28
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('prioritizes urgent subjects and revision topics within available minutes', () => {
    const plan = generateSmartStudyPlan({
      targetDate: '2026-11-28',
      availableMinutes: 120,
      startTime: '18:00',
      subjects: [
        {
          id: 'ml',
          name: 'Machine Learning',
          difficulty: 'Hard',
          confidence_level: 2,
          exam_date: '2026-12-01', // 3 days left
          units: [
            {
              id: 'u1',
              unit_number: 1,
              topics: [
                {
                  id: 't1',
                  title: 'Regression Revision',
                  status: 'Needs Revision',
                  difficulty: 'Medium',
                  estimated_duration: 40,
                },
              ],
            },
            {
              id: 'u3',
              unit_number: 3,
              topics: [
                {
                  id: 't2',
                  title: 'Support Vector Machines',
                  status: 'Not Started',
                  difficulty: 'Hard',
                  estimated_duration: 50,
                },
              ],
            },
          ],
        },
        {
          id: 'eng',
          name: 'Technical Writing',
          difficulty: 'Easy',
          confidence_level: 5,
          exam_date: '2027-01-20',
          units: [
            {
              id: 'u9',
              unit_number: 1,
              topics: [
                {
                  id: 't9',
                  title: 'Report Formatting',
                  status: 'Not Started',
                  difficulty: 'Easy',
                  estimated_duration: 30,
                },
              ],
            },
          ],
        },
      ],
      exams: [{ id: 'e1', subject_id: 'ml', exam_date: '2026-12-01' }],
    });

    expect(plan.blocks.length).toBeGreaterThanOrEqual(2);
    expect(plan.totalMinutes).toBeLessThanOrEqual(120);
    expect(plan.blocks[0].subject_id).toBe('ml');
    expect(plan.blocks[0].session_type).toBe('Revision');
    expect(plan.blocks[0].start_time).toBe('18:00');
    expect(plan.blocks[0].reason).toContain('Needs Revision');
  });

  it('skips topics already scheduled on the target date to avoid duplicates', () => {
    const plan = generateSmartStudyPlan({
      targetDate: '2026-11-28',
      availableMinutes: 90,
      subjects: [
        {
          id: 'algo',
          name: 'Algorithms',
          difficulty: 'Hard',
          confidence_level: 3,
          units: [
            {
              id: 'u1',
              unit_number: 1,
              topics: [
                {
                  id: 'already-planned',
                  title: 'Dynamic Programming',
                  status: 'Not Started',
                  estimated_duration: 45,
                },
                {
                  id: 'open-topic',
                  title: 'Greedy Algorithms',
                  status: 'Not Started',
                  estimated_duration: 45,
                },
              ],
            },
          ],
        },
      ],
      existingSessions: [
        {
          id: 's1',
          session_date: '2026-11-28',
          topic_id: 'already-planned',
          status: 'Planned',
        },
      ],
    });

    expect(plan.blocks.map((b) => b.topic_id)).not.toContain('already-planned');
    expect(plan.blocks.map((b) => b.topic_id)).toContain('open-topic');
  });

  it('caps block duration and prioritizes lighter/revision tasks on Low energy', () => {
    const plan = generateSmartStudyPlan({
      targetDate: '2026-11-28',
      availableMinutes: 90,
      energyLevel: 'Low',
      subjects: [
        {
          id: 'cs',
          name: 'Systems',
          units: [
            {
              id: 'u1',
              unit_number: 1,
              topics: [
                {
                  id: 'hard-new',
                  title: 'Lock-Free Queues',
                  status: 'Not Started',
                  difficulty: 'Hard',
                  estimated_duration: 60,
                },
                {
                  id: 'easy-rev',
                  title: 'Process States Review',
                  status: 'Needs Revision',
                  difficulty: 'Easy',
                  estimated_duration: 40,
                },
              ],
            },
          ],
        },
      ],
    });

    expect(plan.blocks[0].topic_id).toBe('easy-rev');
    expect(plan.blocks[0].duration).toBeLessThanOrEqual(35);
  });
});
