import { useContext } from 'react';
import { FocusTimerContext } from '@/context/FocusTimerContext';

export function useFocusTimer() {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    throw new Error('useFocusTimer must be used inside a FocusTimerProvider.');
  }
  return ctx;
}
