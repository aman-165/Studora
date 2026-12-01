import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildNotifications,
  DEFAULT_NOTIFICATION_PREFS,
} from '@/utils/notificationBuilder';

describe('buildNotifications', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 10, 0, 0)); // 2026-11-28
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('generates exam, overdue task, missed session, revision, and today alerts', () => {
    const alerts = buildNotifications({
      exams: [
        { id: 'e1', exam_name: 'ML Final', exam_date: '2026-11-30' }, // 2 days
      ],
      tasks: [
        { id: 't1', title: 'Lab Sheet 4', status: 'To Do', due_date: '2026-11-26' },
      ],
      sessions: [
        { id: 's1', session_date: '2026-11-27', status: 'Missed', completed: false },
        { id: 's2', session_date: '2026-11-28', status: 'Planned', completed: false },
      ],
      topics: [
        { id: 'top1', status: 'Completed', next_revision_date: '2026-11-28' },
      ],
      todayDate: new Date(2026, 10, 28, 10, 0, 0),
    });

    expect(alerts.map((a) => a.category)).toEqual([
      'exam',
      'task',
      'planner',
      'revision',
      'planner',
    ]);
    expect(alerts[0].title).toContain('ML Final is in 2 days');
    expect(alerts[0].tone).toBe('danger');
  });

  it('respects disabled notification preferences', () => {
    const alerts = buildNotifications({
      exams: [{ id: 'e1', exam_name: 'ML Final', exam_date: '2026-11-29' }],
      tasks: [
        { id: 't1', title: 'Overdue HW', status: 'To Do', due_date: '2026-11-20' },
      ],
      prefs: {
        ...DEFAULT_NOTIFICATION_PREFS,
        examAlerts: false,
        overdueTasks: false,
      },
      todayDate: new Date(2026, 10, 28, 10, 0, 0),
    });

    expect(alerts).toEqual([]);
  });

  it('respects configurable examLeadDays and dueTodayTasks alerts', () => {
    const alerts = buildNotifications({
      exams: [
        { id: 'e2', exam_name: 'Algorithms Midterm', exam_date: '2026-12-08' }, // 10 days away
      ],
      tasks: [
        { id: 't2', title: 'Submit Graph Lab', status: 'To Do', due_date: '2026-11-28' },
      ],
      prefs: {
        ...DEFAULT_NOTIFICATION_PREFS,
        examLeadDays: 14,
        dueTodayTasks: true,
      },
      todayDate: new Date(2026, 10, 28, 10, 0, 0),
    });

    expect(alerts).toHaveLength(2);
    expect(alerts[0].title).toContain('Algorithms Midterm is in 10 days');
    expect(alerts[1].title).toContain('1 task due today');
  });
});
