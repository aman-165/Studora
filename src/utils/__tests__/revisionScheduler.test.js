import { describe, expect, it } from 'vitest';
import {
  computeNextRevisionPlan,
  isRevisionDue,
} from '@/utils/revisionScheduler';

describe('revisionScheduler', () => {
  const baseDate = new Date(2026, 10, 28, 9, 0, 0); // 2026-11-28

  it('progresses through +1d, +3d, +7d, +14d spaced stages', () => {
    const s1 = computeNextRevisionPlan({ currentStage: 0, baseDate });
    expect(s1).toEqual({
      nextStage: 1,
      intervalDays: 1,
      nextRevisionDate: '2026-11-29',
      completedCycle: false,
    });

    const s2 = computeNextRevisionPlan({ currentStage: 1, baseDate });
    expect(s2.nextStage).toBe(2);
    expect(s2.nextRevisionDate).toBe('2026-12-01');

    const s3 = computeNextRevisionPlan({ currentStage: 2, baseDate });
    expect(s3.nextStage).toBe(3);
    expect(s3.nextRevisionDate).toBe('2026-12-05');

    const s4 = computeNextRevisionPlan({ currentStage: 3, baseDate });
    expect(s4.nextStage).toBe(4);
    expect(s4.nextRevisionDate).toBe('2026-12-12');

    const done = computeNextRevisionPlan({
      currentStage: 4,
      confidenceRating: 4,
      baseDate,
    });
    expect(done.completedCycle).toBe(true);
    expect(done.nextRevisionDate).toBeNull();
  });

  it('shortens intervals when confidence is low and clamps before exam date', () => {
    const lowConf = computeNextRevisionPlan({
      currentStage: 2, // normally +7d
      confidenceRating: 2,
      baseDate,
    });
    expect(lowConf.intervalDays).toBe(3);
    expect(lowConf.nextRevisionDate).toBe('2026-12-01');

    const clamped = computeNextRevisionPlan({
      currentStage: 3, // normally +14d -> Dec 12
      confidenceRating: 4,
      examDate: '2026-12-04',
      baseDate,
    });
    expect(clamped.nextRevisionDate).toBe('2026-12-03');
  });

  it('identifies due revisions from Needs Revision status or due date', () => {
    expect(isRevisionDue({ status: 'Needs Revision' }, '2026-11-28')).toBe(
      true
    );
    expect(
      isRevisionDue(
        { status: 'Completed', next_revision_date: '2026-11-28' },
        '2026-11-28'
      )
    ).toBe(true);
    expect(
      isRevisionDue(
        { status: 'Completed', next_revision_date: '2026-12-02' },
        '2026-11-28'
      )
    ).toBe(false);
  });
});
