import { describe, expect, it } from 'vitest';
import { detectSessionTimeConflicts } from '../plannerConflicts';

describe('plannerConflicts', () => {
  const existing = [
    {
      id: 's1',
      session_date: '2026-12-01',
      start_time: '18:00:00',
      duration: 60,
      status: 'Planned',
    },
    {
      id: 's2',
      session_date: '2026-12-01',
      start_time: '20:00:00',
      duration: 45,
      status: 'Missed',
    },
  ];

  it('detects overlapping planned sessions on the same date', () => {
    const conflicts = detectSessionTimeConflicts(existing, {
      session_date: '2026-12-01',
      start_time: '18:30',
      duration: 45,
    });
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].id).toBe('s1');
  });

  it('ignores missed/rescheduled sessions, self-edits, and non-overlapping slots', () => {
    expect(
      detectSessionTimeConflicts(existing, {
        id: 's1',
        session_date: '2026-12-01',
        start_time: '18:15',
        duration: 45,
      })
    ).toHaveLength(0);

    expect(
      detectSessionTimeConflicts(existing, {
        session_date: '2026-12-01',
        start_time: '20:10',
        duration: 30,
      })
    ).toHaveLength(0);

    expect(
      detectSessionTimeConflicts(existing, {
        session_date: '2026-12-01',
        start_time: '19:00',
        duration: 45,
      })
    ).toHaveLength(0);
  });
});
