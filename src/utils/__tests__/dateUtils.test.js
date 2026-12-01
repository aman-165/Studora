import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  calculateStudyStreaks,
  formatCountdown,
  getDaysRemaining,
  getGreeting,
  getLast7Days,
  parseLocalDate,
  toLocalDateString,
} from '@/utils/dateUtils';

describe('dateUtils', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 10, 30, 0)); // 2026-11-28
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns appropriate greeting for morning, afternoon, and evening', () => {
    expect(getGreeting(new Date(2026, 10, 28, 9, 0))).toBe('Good Morning');
    expect(getGreeting(new Date(2026, 10, 28, 14, 0))).toBe('Good Afternoon');
    expect(getGreeting(new Date(2026, 10, 28, 20, 0))).toBe('Good Evening');
  });

  it('round-trips local YYYY-MM-DD strings without UTC off-by-one drift', () => {
    const str = toLocalDateString(new Date(2026, 10, 28));
    expect(str).toBe('2026-11-28');

    const parsed = parseLocalDate('2026-11-28');
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(10);
    expect(parsed.getDate()).toBe(28);
    expect(parseLocalDate('')).toBeNull();
  });

  it('calculates days remaining and formats countdown labels accurately', () => {
    expect(getDaysRemaining('2026-11-28')).toBe(0);
    expect(getDaysRemaining('2026-11-29')).toBe(1);
    expect(getDaysRemaining('2026-12-03')).toBe(5);
    expect(getDaysRemaining('2026-11-27')).toBe(-1);

    expect(formatCountdown(null)).toBe('No date');
    expect(formatCountdown(-1)).toBe('Completed');
    expect(formatCountdown(0)).toBe('Today');
    expect(formatCountdown(1)).toBe('Tomorrow');
    expect(formatCountdown(5)).toBe('5 days left');
  });

  it('builds 7 rolling days ending today', () => {
    const days = getLast7Days();
    expect(days).toHaveLength(7);
    expect(days[0].dateStr).toBe('2026-11-22');
    expect(days[6].dateStr).toBe('2026-11-28');
  });

  it('computes current and longest streaks accurately including duplicate days and gaps', () => {
    expect(calculateStudyStreaks([])).toEqual({
      currentStreak: 0,
      longestStreak: 0,
    });

    // Streak ending today with duplicate timestamps on same day
    expect(
      calculateStudyStreaks([
        '2026-11-26',
        '2026-11-27',
        '2026-11-27',
        '2026-11-28',
      ])
    ).toEqual({
      currentStreak: 3,
      longestStreak: 3,
    });

    // Streak ending yesterday still counts as active currentStreak
    expect(
      calculateStudyStreaks(['2026-11-26', '2026-11-27'])
    ).toEqual({
      currentStreak: 2,
      longestStreak: 2,
    });

    // Broken older streak preserves longestStreak while currentStreak resets
    expect(
      calculateStudyStreaks([
        '2026-11-10',
        '2026-11-11',
        '2026-11-12',
        '2026-11-13',
        '2026-11-28',
      ])
    ).toEqual({
      currentStreak: 1,
      longestStreak: 4,
    });
  });
});
