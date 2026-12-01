import { describe, expect, it } from 'vitest';
import { generateAnalyticsInsights } from '@/utils/analyticsInsights';

describe('generateAnalyticsInsights', () => {
  const today = new Date(2026, 10, 28, 12, 0, 0); // Saturday Nov 28, 2026

  it('computes week-over-week growth and average Pomodoro duration', () => {
    const insights = generateAnalyticsInsights({
      todayDate: today,
      weeklyGoalHours: 18,
      completedSessions: [
        // Last week (Nov 16 - Nov 22): 100 mins
        {
          id: 's1',
          session_date: '2026-11-18',
          duration: 100,
          session_type: 'Study',
          subject_id: 'sub1',
        },
        // This week (Nov 23 - Nov 28): 120 mins (+20%) across 3 Pomodoros (avg 40m)
        {
          id: 's2',
          session_date: '2026-11-25',
          duration: 40,
          session_type: 'Pomodoro',
          subject_id: 'sub1',
        },
        {
          id: 's3',
          session_date: '2026-11-26',
          duration: 40,
          session_type: 'Pomodoro',
          subject_id: 'sub1',
        },
        {
          id: 's4',
          session_date: '2026-11-27',
          duration: 40,
          session_type: 'Pomodoro',
          subject_id: 'sub1',
        },
      ],
      subjects: [
        {
          id: 'sub1',
          name: 'Algorithms',
          difficulty: 'Hard',
          confidence_level: 3,
          units: [],
        },
      ],
    });

    expect(insights.some((i) => i.title.includes('20% more this week'))).toBe(
      true
    );
    expect(
      insights.some((i) => i.title.includes('average focus session is 40 minutes'))
    ).toBe(true);
  });

  it('flags approaching exam with incomplete syllabus and neglected high-priority subject', () => {
    const insights = generateAnalyticsInsights({
      todayDate: today,
      completedSessions: [
        {
          id: 's1',
          session_date: '2026-11-23', // 5 days ago
          duration: 30,
          session_type: 'Pomodoro',
          subject_id: 'ml',
        },
      ],
      subjects: [
        {
          id: 'ml',
          name: 'Machine Learning',
          difficulty: 'Hard',
          confidence_level: 2,
          exam_date: '2026-12-03', // 5 days left
          units: [
            {
              id: 'u1',
              unit_number: 1,
              title: 'Models',
              topics: [
                { id: 't1', status: 'Completed' },
                { id: 't2', status: 'Not Started' },
                { id: 't3', status: 'Not Started' },
              ],
            },
          ],
        },
      ],
      exams: [
        {
          id: 'ex1',
          subject_id: 'ml',
          exam_date: '2026-12-03',
        },
      ],
    });

    expect(
      insights.some(
        (i) => i.id === 'exam_risk' && i.title.includes('Machine Learning')
      )
    ).toBe(true);
    expect(
      insights.some(
        (i) =>
          i.id === 'neglected_priority' && i.title.includes('hasn\'t been studied in 5 days')
      )
    ).toBe(true);
  });
});
