import { describe, expect, it } from 'vitest';
import {
  buildStudyHeatmapWeeks,
  buildWeeklyChallenges,
  calculateLevelProgress,
} from '../gamificationAndWidgets';

describe('gamificationAndWidgets', () => {
  it('computes progressive academic levels and rank titles', () => {
    const lvl1 = calculateLevelProgress(0);
    expect(lvl1.level).toBe(1);
    expect(lvl1.rankTitle).toBe('Starter');
    expect(lvl1.progressPct).toBe(0);

    const higher = calculateLevelProgress(400);
    expect(higher.level).toBeGreaterThanOrEqual(3);
    expect(higher.rankTitle).toBe('Consistent Scholar');
    expect(higher.xpIntoLevel).toBeLessThan(higher.xpForNextLevel);
  });

  it('builds 12-week heatmap grid and ignores future days', () => {
    const endDate = new Date(2026, 10, 29); // Sunday Nov 29, 2026
    const heatmap = buildStudyHeatmapWeeks(
      {
        '2026-11-29': 150,
        '2026-11-28': 45,
        '2026-12-05': 90, // future
      },
      { weeks: 12, endDate }
    );

    expect(heatmap.columns).toHaveLength(12);
    expect(heatmap.activeDays).toBe(2);
    expect(heatmap.totalMinutes).toBe(195);

    const lastWeek = heatmap.columns[11];
    expect(lastWeek.days[6].level).toBe(4);
    expect(lastWeek.days[5].level).toBe(2);
  });

  it('evaluates weekly personal challenges from study activity', () => {
    const challenges = buildWeeklyChallenges({
      weeklyStudyHours: 10,
      weeklyGoalHours: 18,
      activeDaysThisWeek: 5,
      weeklyCompletedSessions: 4,
    });

    expect(challenges).toHaveLength(3);
    expect(challenges[0].completed).toBe(true);
    expect(challenges[1].completed).toBe(true);
    expect(challenges[2].completed).toBe(false);
  });
});
