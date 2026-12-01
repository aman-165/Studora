import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

const SIZE_CLASSES = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-9 w-9',
};

export function LoadingSpinner({ size = 'md', label, className }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center gap-2 text-text-secondary', className)}
    >
      <Loader2
        className={cn('animate-spin text-accent', SIZE_CLASSES[size] || SIZE_CLASSES.md)}
      />
      {label && <span className="text-sm font-medium">{label}</span>}
      <span className="sr-only">{label || 'Loading'}</span>
    </div>
  );
}

export function PageLoader({ message = 'Loading workspace...' }) {
  return (
    <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <LoadingSpinner size="lg" />
      <p className="text-sm font-medium text-text-secondary">{message}</p>
    </div>
  );
}
