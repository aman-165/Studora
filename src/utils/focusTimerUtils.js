const VALID_MODES = ['focus', 'short_break', 'long_break'];

export function getTimerStorageKey(userId) {
  return `exam-tracker-focus-timer-${userId || 'guest'}`;
}

export function clearTimerSnapshot(userId) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(getTimerStorageKey(userId));
  } catch {
    // Ignore storage access errors in restricted environments.
  }
}

export function clampFocusMinutes(value, fallback = 25) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.min(180, Math.round(num));
}

export function computeRemainingSeconds(endAt, now = Date.now()) {
  if (!Number.isFinite(endAt)) return 0;
  return Math.max(0, Math.ceil((endAt - now) / 1000));
}

export function getModeDurationMinutes(
  mode,
  { focusMinutes = 25, shortBreakMinutes = 5, longBreakMinutes = 15 } = {}
) {
  if (mode === 'short_break') return shortBreakMinutes;
  if (mode === 'long_break') return longBreakMinutes;
  return focusMinutes;
}

/**
 * Returns true if the timer is actively running or paused mid-session with elapsed time.
 */
export function hasActiveOrPausedSession({
  isRunning = false,
  secondsLeft = 0,
  totalSeconds = 0,
} = {}) {
  if (isRunning) return true;
  return secondsLeft > 0 && secondsLeft < totalSeconds;
}

/**
 * Extracts a persisted unsaved completion payload if an earlier save failed offline.
 */
export function extractPendingCompletion(saved) {
  const pending = saved?.pendingCompletion;
  if (!pending || typeof pending !== 'object') return null;
  const elapsedSeconds = Number(pending.elapsedSeconds);
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return null;

  return {
    mode: VALID_MODES.includes(pending.mode) ? pending.mode : 'focus',
    elapsedSeconds,
    plannedSessionId: pending.plannedSessionId || null,
    subjectId: pending.subjectId || null,
    topicId: pending.topicId || null,
    notes: typeof pending.notes === 'string' ? pending.notes : '',
    markTopicDone: Boolean(pending.markTopicDone),
  };
}

/**
 * Restores persisted timer state safely across page changes and browser refreshes.
 * Flags `expiredWhileAway` when a running countdown reached zero while closed.
 */
export function restoreTimerSnapshot(
  saved,
  {
    defaultFocusMinutes = 25,
    shortBreakMinutes = 5,
    longBreakMinutes = 15,
    now = Date.now(),
  } = {}
) {
  if (!saved || typeof saved !== 'object') return null;

  const mode = VALID_MODES.includes(saved.mode) ? saved.mode : 'focus';
  const rawFocusMins = Number(saved.customFocusMinutes);
  const customFocusMinutes =
    Number.isFinite(rawFocusMins) && rawFocusMins >= 1
      ? Math.min(180, Math.round(rawFocusMins))
      : defaultFocusMinutes;

  const totalModeSeconds =
    getModeDurationMinutes(mode, {
      focusMinutes: customFocusMinutes,
      shortBreakMinutes,
      longBreakMinutes,
    }) * 60;

  if (saved.isRunning && Number.isFinite(saved.endAt)) {
    const remaining = computeRemainingSeconds(saved.endAt, now);
    if (remaining <= 0) {
      return {
        mode,
        customFocusMinutes,
        secondsLeft: 0,
        isRunning: false,
        endAt: null,
        expiredWhileAway: true,
        totalModeSeconds,
      };
    }

    return {
      mode,
      customFocusMinutes,
      secondsLeft: remaining,
      isRunning: true,
      endAt: saved.endAt,
      expiredWhileAway: false,
      totalModeSeconds,
    };
  }

  const parsedSeconds = Number(saved.secondsLeft);
  const secondsLeft =
    Number.isFinite(parsedSeconds) && parsedSeconds >= 0
      ? Math.min(totalModeSeconds, Math.round(parsedSeconds))
      : totalModeSeconds;

  return {
    mode,
    customFocusMinutes,
    secondsLeft,
    isRunning: false,
    endAt: null,
    expiredWhileAway: false,
    totalModeSeconds,
  };
}
