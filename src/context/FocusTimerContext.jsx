import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { saveCompletedFocusSession } from '@/services/focusService';
import {
  clampFocusMinutes,
  computeRemainingSeconds,
  extractPendingCompletion,
  getModeDurationMinutes,
  getTimerStorageKey,
  hasActiveOrPausedSession,
  restoreTimerSnapshot,
} from '@/utils/focusTimerUtils';

export const FocusTimerContext = createContext(null);

function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.36);
    });
  } catch {
    // Ignore audio context blocks when browser autoplay policy restricts sound.
  }
}

export function FocusTimerProvider({ children }) {
  const { user, profile } = useAuth();
  const toast = useToast();

  const focusMins = Number(profile?.pomodoro_focus_minutes || 25);
  const shortBreakMins = Number(profile?.pomodoro_short_break_minutes || 5);
  const longBreakMins = Number(profile?.pomodoro_long_break_minutes || 15);
  const storageKey = getTimerStorageKey(user?.id);

  const [mode, setMode] = useState('focus');
  const [customFocusMinutes, setCustomFocusMinutes] = useState(focusMins);
  const [secondsLeft, setSecondsLeft] = useState(focusMins * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [endAt, setEndAt] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [plannedSessionId, setPlannedSessionId] = useState(null);
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [notes, setNotes] = useState('');
  const [markTopicDone, setMarkTopicDone] = useState(false);

  const [pendingCompletion, setPendingCompletion] = useState(null);
  const [saving, setSaving] = useState(false);
  const [lastSavedEvent, setLastSavedEvent] = useState(null);
  const [hydrated, setHydrated] = useState(false);

  const hasCustomizedDurationRef = useRef(false);
  const completingRef = useRef(false);
  const expiredOnRestoreRef = useRef(null);

  const totalSeconds = useMemo(
    () =>
      getModeDurationMinutes(mode, {
        focusMinutes: customFocusMinutes,
        shortBreakMinutes: shortBreakMins,
        longBreakMinutes: longBreakMins,
      }) * 60,
    [mode, customFocusMinutes, shortBreakMins, longBreakMins]
  );

  // Hydrate timer state whenever the authenticated user changes.
  useEffect(() => {
    setHydrated(false);
    expiredOnRestoreRef.current = null;

    if (!user?.id) {
      hasCustomizedDurationRef.current = false;
      setMode('focus');
      setCustomFocusMinutes(focusMins);
      setSecondsLeft(focusMins * 60);
      setIsRunning(false);
      setEndAt(null);
      setPlannedSessionId(null);
      setSubjectId('');
      setTopicId('');
      setNotes('');
      setMarkTopicDone(false);
      setPendingCompletion(null);
      setHydrated(true);
      return;
    }

    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      const restored = restoreTimerSnapshot(saved, {
        defaultFocusMinutes: focusMins,
        shortBreakMinutes: shortBreakMins,
        longBreakMinutes: longBreakMins,
      });
      const restoredPending = extractPendingCompletion(saved);

      if (restored) {
        hasCustomizedDurationRef.current = Boolean(
          saved?.customFocusMinutes && Number(saved.customFocusMinutes) !== focusMins
        );
        setMode(restored.mode);
        setCustomFocusMinutes(restored.customFocusMinutes);
        setSecondsLeft(restored.secondsLeft);
        setIsRunning(restored.isRunning);
        setEndAt(restored.endAt);
        setPlannedSessionId(saved.plannedSessionId || null);
        setSubjectId(saved.subjectId || '');
        setTopicId(saved.topicId || '');
        setNotes(saved.notes || '');
        setMarkTopicDone(Boolean(saved.markTopicDone));
        setSoundEnabled(saved.soundEnabled !== false);
        setPendingCompletion(restoredPending);

        if (restored.expiredWhileAway) {
          expiredOnRestoreRef.current = {
            mode: restored.mode,
            elapsedSeconds: restored.totalModeSeconds,
            plannedSessionId: saved.plannedSessionId || null,
            subjectId: saved.subjectId || null,
            topicId: saved.topicId || null,
            notes: saved.notes || '',
            markTopicDone: Boolean(saved.markTopicDone),
          };
        }
      } else {
        setPendingCompletion(restoredPending);
      }
    } catch {
      localStorage.removeItem(storageKey);
    }

    setHydrated(true);
  }, [user?.id, storageKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync profile defaults while timer is idle with untouched preset.
  useEffect(() => {
    if (!hydrated || isRunning || hasCustomizedDurationRef.current) return;
    if (pendingCompletion || expiredOnRestoreRef.current) return;

    setCustomFocusMinutes(focusMins);
    setSecondsLeft((prev) => {
      if (mode === 'focus' && prev === customFocusMinutes * 60) {
        return focusMins * 60;
      }
      if (mode === 'short_break') return shortBreakMins * 60;
      if (mode === 'long_break') return longBreakMins * 60;
      return prev;
    });
  }, [
    focusMins,
    shortBreakMins,
    longBreakMins,
    hydrated,
    isRunning,
    mode,
    pendingCompletion,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist snapshot continuously for crash/refresh safety.
  useEffect(() => {
    if (!hydrated || !user?.id) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          mode,
          customFocusMinutes,
          secondsLeft,
          isRunning,
          endAt,
          soundEnabled,
          plannedSessionId,
          subjectId,
          topicId,
          notes,
          markTopicDone,
          pendingCompletion,
        })
      );
    } catch {
      // Ignore storage quota issues.
    }
  }, [
    hydrated,
    user?.id,
    storageKey,
    mode,
    customFocusMinutes,
    secondsLeft,
    isRunning,
    endAt,
    soundEnabled,
    plannedSessionId,
    subjectId,
    topicId,
    notes,
    markTopicDone,
    pendingCompletion,
  ]);

  const persistCompletionPayload = useCallback(
    async (completion) => {
      if (!user?.id || completingRef.current) return false;
      completingRef.current = true;
      setSaving(true);

      const loggedMinutes = Math.max(
        1,
        Math.round(completion.elapsedSeconds / 60)
      );

      try {
        await saveCompletedFocusSession(user.id, {
          planned_session_id: completion.plannedSessionId || null,
          subject_id: completion.subjectId || null,
          topic_id: completion.topicId || null,
          duration: loggedMinutes,
          session_type: 'Pomodoro',
          notes: completion.notes || '',
          markTopicCompleted: Boolean(
            completion.topicId && completion.markTopicDone
          ),
        });

        setPendingCompletion(null);
        setPlannedSessionId(null);
        setSecondsLeft(
          getModeDurationMinutes('focus', {
            focusMinutes: customFocusMinutes,
            shortBreakMinutes: shortBreakMins,
            longBreakMinutes: longBreakMins,
          }) * 60
        );
        setLastSavedEvent({
          id: Date.now(),
          minutes: loggedMinutes,
          subjectId: completion.subjectId || null,
        });

        toast.success(
          'Focus session saved!',
          completion.plannedSessionId
            ? `Planned session completed with ${loggedMinutes} minutes logged.`
            : `${loggedMinutes} minutes logged to your study history and streak.`
        );
        return true;
      } catch (err) {
        setPendingCompletion(completion);
        toast.error(
          'Could not save session yet',
          err?.message ||
            'Your completed study time is preserved locally. Retry when connected.'
        );
        return false;
      } finally {
        setSaving(false);
        completingRef.current = false;
      }
    },
    [user?.id, customFocusMinutes, shortBreakMins, longBreakMins, toast]
  );

  const handleFinishSession = useCallback(
    async (elapsedSeconds, finishedMode = mode) => {
      if (completingRef.current) return;
      setIsRunning(false);
      setEndAt(null);

      if (soundEnabled) {
        playCompletionChime();
      }

      if (finishedMode !== 'focus') {
        const label =
          finishedMode === 'short_break' ? 'Short Break' : 'Long Break';
        toast.info(
          `${label} finished`,
          'Ready to jump back into a focus block.'
        );
        setMode('focus');
        setSecondsLeft(customFocusMinutes * 60);
        return;
      }

      await persistCompletionPayload({
        mode: 'focus',
        elapsedSeconds,
        plannedSessionId,
        subjectId: subjectId || null,
        topicId: topicId || null,
        notes,
        markTopicDone,
      });
    },
    [
      mode,
      soundEnabled,
      toast,
      customFocusMinutes,
      persistCompletionPayload,
      plannedSessionId,
      subjectId,
      topicId,
      notes,
      markTopicDone,
    ]
  );

  // Recover sessions that finished while tab was closed or saved offline previously.
  useEffect(() => {
    if (!hydrated || !user?.id) return;
    if (expiredOnRestoreRef.current) {
      const payload = expiredOnRestoreRef.current;
      expiredOnRestoreRef.current = null;
      if (payload.mode === 'focus') {
        persistCompletionPayload(payload);
      } else {
        setMode('focus');
        setSecondsLeft(customFocusMinutes * 60);
      }
    }
  }, [hydrated, user?.id, customFocusMinutes, persistCompletionPayload]);

  // Auto-retry failed saves once the browser comes back online.
  useEffect(() => {
    if (!pendingCompletion || !user?.id) return undefined;
    const handleOnline = () => {
      persistCompletionPayload(pendingCompletion);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [pendingCompletion, user?.id, persistCompletionPayload]);

  // Global interval driven by wall-clock `endAt` timestamp across all routes.
  useEffect(() => {
    if (!isRunning || !endAt) return undefined;

    const tick = () => {
      const remaining = computeRemainingSeconds(endAt);
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        handleFinishSession(totalSeconds, mode);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [isRunning, endAt, totalSeconds, mode, handleFinishSession]);

  const toggleTimer = useCallback(() => {
    if (isRunning) {
      const remaining = endAt ? computeRemainingSeconds(endAt) : secondsLeft;
      setSecondsLeft(remaining);
      setIsRunning(false);
      setEndAt(null);
    } else {
      const duration = secondsLeft > 0 ? secondsLeft : totalSeconds;
      setSecondsLeft(duration);
      setEndAt(Date.now() + duration * 1000);
      setIsRunning(true);
    }
  }, [isRunning, endAt, secondsLeft, totalSeconds]);

  const resetTimer = useCallback(() => {
    setIsRunning(false);
    setEndAt(null);
    expiredOnRestoreRef.current = null;
    setSecondsLeft(totalSeconds);
  }, [totalSeconds]);

  const changeMode = useCallback(
    (nextMode) => {
      setIsRunning(false);
      setEndAt(null);
      expiredOnRestoreRef.current = null;
      setMode(nextMode);
      const mins = getModeDurationMinutes(nextMode, {
        focusMinutes: customFocusMinutes,
        shortBreakMinutes: shortBreakMins,
        longBreakMinutes: longBreakMins,
      });
      setSecondsLeft(mins * 60);
    },
    [customFocusMinutes, shortBreakMins, longBreakMins]
  );

  const updateCustomFocusDuration = useCallback(
    (minutes) => {
      const clamped = clampFocusMinutes(minutes, focusMins);
      hasCustomizedDurationRef.current = clamped !== focusMins;
      setCustomFocusMinutes(clamped);
      if (!isRunning && mode === 'focus') {
        setSecondsLeft(clamped * 60);
      }
    },
    [focusMins, isRunning, mode]
  );

  const applyLaunchTarget = useCallback(
    (launchState = {}) => {
      const hasDuration =
        Number.isFinite(Number(launchState.durationMinutes)) &&
        Number(launchState.durationMinutes) >= 1;
      const launchMins = hasDuration
        ? clampFocusMinutes(launchState.durationMinutes, focusMins)
        : focusMins;

      hasCustomizedDurationRef.current = hasDuration;
      setIsRunning(false);
      setEndAt(null);
      expiredOnRestoreRef.current = null;
      setMode('focus');
      setCustomFocusMinutes(launchMins);
      setSecondsLeft(launchMins * 60);
      setPlannedSessionId(launchState.plannedSessionId || null);
      if (launchState.subjectId !== undefined) {
        setSubjectId(launchState.subjectId || '');
      }
      setTopicId(launchState.topicId || '');
      setNotes(launchState.topicTitle || '');
      setMarkTopicDone(false);
    },
    [focusMins]
  );

  const retryPendingCompletion = useCallback(() => {
    if (!pendingCompletion) return Promise.resolve(false);
    return persistCompletionPayload(pendingCompletion);
  }, [pendingCompletion, persistCompletionPayload]);

  const dismissPendingCompletion = useCallback(() => {
    setPendingCompletion(null);
  }, []);

  const hasBusySession = useMemo(
    () =>
      hasActiveOrPausedSession({
        isRunning,
        secondsLeft,
        totalSeconds,
      }),
    [isRunning, secondsLeft, totalSeconds]
  );

  const value = useMemo(
    () => ({
      hydrated,
      mode,
      customFocusMinutes,
      secondsLeft,
      totalSeconds,
      isRunning,
      soundEnabled,
      setSoundEnabled,
      plannedSessionId,
      setPlannedSessionId,
      subjectId,
      setSubjectId,
      topicId,
      setTopicId,
      notes,
      setNotes,
      markTopicDone,
      setMarkTopicDone,
      pendingCompletion,
      saving,
      lastSavedEvent,
      hasBusySession,
      toggleTimer,
      resetTimer,
      changeMode,
      updateCustomFocusDuration,
      applyLaunchTarget,
      finishSessionNow: (elapsed) => handleFinishSession(elapsed, mode),
      retryPendingCompletion,
      dismissPendingCompletion,
    }),
    [
      hydrated,
      mode,
      customFocusMinutes,
      secondsLeft,
      totalSeconds,
      isRunning,
      soundEnabled,
      plannedSessionId,
      subjectId,
      topicId,
      notes,
      markTopicDone,
      pendingCompletion,
      saving,
      lastSavedEvent,
      hasBusySession,
      toggleTimer,
      resetTimer,
      changeMode,
      updateCustomFocusDuration,
      applyLaunchTarget,
      handleFinishSession,
      retryPendingCompletion,
      dismissPendingCompletion,
    ]
  );

  return (
    <FocusTimerContext.Provider value={value}>
      {children}
    </FocusTimerContext.Provider>
  );
}
