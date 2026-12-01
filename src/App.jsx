import { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { ErrorBoundary } from '@/components/common';
import { AuthProvider } from '@/context/AuthContext';
import { FocusTimerProvider } from '@/context/FocusTimerContext';
import { ToastProvider } from '@/context/ToastContext';
import AppRouter from '@/routes/AppRouter';
import { applyTheme } from '@/utils/theme';

export default function App() {
  useEffect(() => {
    applyTheme();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <ToastProvider>
          <AuthProvider>
            <FocusTimerProvider>
              <AppRouter />
            </FocusTimerProvider>
          </AuthProvider>
        </ToastProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
