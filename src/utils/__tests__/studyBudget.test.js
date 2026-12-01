import { describe, expect, it } from 'vitest';
import {
  getDateBudgetInfo,
  planMissedSessionRebalance,
} from '../studyBudget';

describe('studyBudget & missed session rebalancer', () => {
  it('distinguishes weekday vs weekend budgets', () => {
    const prefs = {
      weekdayMinutes: 120,
      weekendMinutes: 240,
      preferredStartTime: '18:30',
      weekendStartTime: '10:00',
      maxDailyMinutes: 300,
    };

    // 2026-11-30 is Monday; 2026-11-29 is Sunday
    const mon = getDateBudgetInfo('2026-11-30', prefs);
    const sun = getDateBudgetInfo('2026-11-29', prefs);

    expect(mon.isWeekend).toBe(false);
    expect(mon.targetMinutes).toBe(120);
    expect(mon.preferredStartTime).toBe('18:30');

    expect(sun.isWeekend).toBe(true);
    expect(sun.targetMinutes).toBe(240);
    expect(sun.preferredStartTime).toBe('10:00');
  });

  it('rebalances missed sessions across multiple days without overloading one day', () => {
    const result = planMissedSessionRebalance({
      startDateStr: '2026-11-30',
      horizonDays: 4,
      budgetPrefs: {
        weekdayMinutes: 90,
        weekendMinutes: 120,
        preferredStartTime: '18:00',
        weekendStartTime: '10:00',
        maxDailyMinutes: 90,
      },
      subjects: [{ id: 's1', name: 'Physics' }],
      exams: [{ subject_id: 's1', exam_date: '2026-12-03' }],
      existingSessions: [
        { session_date: '2026-11-30', start_time: '18:00', duration: 60, status: 'Planned' },
      ],
      missedSessions: [
        { id: 'm1', subject_id: 's1', session_date: '2026-11-28', duration: 60, priority: 'Critical', notes: 'Optics' },
        { id: 'm2', subject_id: 's1', session_date: '2026-11-27', duration: 60, priority: 'High', notes: 'Waves' },
      ],
    });

    expect(result.proposals).toHaveLength(2);
    expect(result.unplaced).toHaveLength(0);
    // Day 1 (2026-11-30) only has 30m free out of 90m, so 60m sessions roll cleanly to Dec 1 & Dec 2
    expect(result.proposals[0].newDate).toBe('2026-12-01');
    expect(result.proposals[1].newDate).toBe('2026-12-02');
  });
});
