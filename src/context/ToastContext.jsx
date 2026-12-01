import { createContext, useCallback, useMemo, useState } from 'react';
import { ToastContainer } from '@/components/common/Toast';

export const ToastContext = createContext(null);

let toastCounter = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, description, variant = 'info', duration = 4000 }) => {
      const id = `toast-${Date.now()}-${++toastCounter}`;
      setToasts((prev) => [...prev.slice(-4), { id, title, description, variant }]);

      if (duration > 0) {
        window.setTimeout(() => {
          dismissToast(id);
        }, duration);
      }

      return id;
    },
    [dismissToast]
  );

  const toast = useMemo(
    () => ({
      show: (options) => addToast(options),
      success: (title, description) =>
        addToast({ title, description, variant: 'success' }),
      error: (title, description) =>
        addToast({ title, description, variant: 'danger', duration: 5000 }),
      warning: (title, description) =>
        addToast({ title, description, variant: 'warning' }),
      info: (title, description) =>
        addToast({ title, description, variant: 'info' }),
      dismiss: dismissToast,
    }),
    [addToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}
