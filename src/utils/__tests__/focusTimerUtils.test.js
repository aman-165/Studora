import { describe, expect, it } from 'vitest';
import {
  clampFocusMinutes,
  computeRemainingSeconds,
  extractPendingCompletion,
  getModeDurationMinutes,
  hasActiveOrPausedSession,
  restoreTimerSnapshot,
} from '@/utils/focusTimerUtils';

describe('focusTimerUtils', () => {
  it('computes remaining seconds from endAt timestamp safely', () => {
    const now = 1_000_000;
    expect(computeRemainingSeconds(now + 45_200, now)).toBe(46);
    expect(computeRemainingSeconds(now, now)).toBe(0);
    expect(computeRemainingSeconds(now - 5_000, now)).toBe(0);
    expect(computeRemainingSeconds(null, now)).toBe(0);
  });

  it('resolves mode durations with fallback defaults', () => {
    const cfg = {
      focusMinutes: 30,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
    };
    expect(getModeDurationMinutes('focus', cfg)).toBe(30);
    expect(getModeDurationMinutes('short_break', cfg)).toBe(5);
    expect(getModeDurationMinutes('long_break', cfg)).toBe(15);
  });

  it('restores active running timer with updated remaining seconds', () => {
    const now = 1_700_000_000_000;
    const restored = restoreTimerSnapshot(
      {
        mode: 'focus',
        customFocusMinutes: 25,
        isRunning: true,
        endAt: now + 90_000,
      },
      { now }
    );

    expect(restored).toEqual({
      mode: 'focus',
      customFocusMinutes: 25,
      secondsLeft: 90,
      isRunning: true,
      endAt: now + 90_000,
      expiredWhileAway: false,
      totalModeSeconds: 1500,
    });
  });

  it('flags expiredWhileAway when running timer finished while tab was closed', () => {
    const now = 1_700_000_000_000;
    const restored = restoreTimerSnapshot(
      {
        mode: 'focus',
        customFocusMinutes: 25,
        isRunning: true,
        endAt: now - 12_000,
      },
      { now }
    );

    expect(restored).toEqual({
      mode: 'focus',
      customFocusMinutes: 25,
      secondsLeft: 0,
      isRunning: false,
      endAt: null,
      expiredWhileAway: true,
      totalModeSeconds: 1500,
    });
  });

  it('clamps paused seconds and returns null for invalid snapshots', () => {
    expect(restoreTimerSnapshot(null)).toBeNull();

    const restored = restoreTimerSnapshot(
      {
        mode: 'short_break',
        customFocusMinutes: 25,
        secondsLeft: 9999,
        isRunning: false,
        endAt: null,
      },
      { shortBreakMinutes: 5 }
    );

    expect(restored.secondsLeft).toBe(300);
    expect(restored.isRunning).toBe(false);
    expect(restored.expiredWhileAway).toBe(false);
  });

  it('detects active/paused sessions and extracts pending offline completions', () => {
    expect(
      hasActiveOrPausedSession({ isRunning: false, secondsLeft: 1500, totalSeconds: 1500 })
    ).toBe(false);
    expect(
      hasActiveOrPausedSession({ isRunning: false, secondsLeft: 900, totalSeconds: 1500 })
    ).toBe(true);
    expect(
      hasActiveOrPausedSession({ isRunning: true, secondsLeft: 1500, totalSeconds: 1500 })
    ).toBe(true);

    expect(clampFocusMinutes('', 25)).toBe(25);
    expect(clampFocusMinutes(240, 25)).toBe(180);

    expect(
      extractPendingCompletion({
        pendingCompletion: {
          mode: 'focus',
          elapsedSeconds: 1500,
          subjectId: 'sub-1',
          notes: 'Graph theory',
          markTopicDone: true,
        },
      })
    ).toEqual({
      mode: 'focus',
      elapsedSeconds: 1500,
      plannedSessionId: null,
      subjectId: 'sub-1',
      topicId: null,
      notes: 'Graph theory',
      markTopicDone: true,
    });
    expect(extractPendingCompletion({ pendingCompletion: { elapsedSeconds: 0 } })).toBeNull();
  });
});
