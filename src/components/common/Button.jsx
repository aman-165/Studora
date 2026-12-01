import { forwardRef } from 'react';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

const VARIANT_CLASSES = {
  primary:
    'bg-brand text-text-inverse hover:bg-brand-hover shadow-xs border border-transparent',
  accent:
    'bg-brand text-text-inverse hover:bg-brand-hover shadow-xs border border-transparent',
  secondary:
    'bg-bg-subtle text-primary hover:bg-border/70 border border-transparent',
  outline:
    'bg-surface text-primary border border-border-strong hover:bg-surface-hover shadow-xs',
  ghost:
    'bg-transparent text-text-secondary hover:bg-bg-subtle hover:text-primary border border-transparent',
  danger:
    'bg-danger text-text-inverse hover:bg-red-700 shadow-xs border border-transparent',
};

const SIZE_CLASSES = {
  xs: 'min-h-8 px-2.5 py-1 text-xs gap-1 rounded-lg',
  sm: 'min-h-9 px-3 py-1.5 text-xs gap-1.5 rounded-lg',
  md: 'min-h-11 sm:min-h-10 px-4 py-2 text-sm gap-2 rounded-lg',
  lg: 'min-h-11 px-5 py-2.5 text-sm gap-2 rounded-xl',
  icon: 'h-10 w-10 p-0 rounded-lg',
};

export const Button = forwardRef(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    isLoading = false,
    disabled = false,
    leftIcon: LeftIcon,
    rightIcon: RightIcon,
    className,
    type = 'button',
    fullWidth = false,
    ...props
  },
  ref
) {
  const isDisabled = disabled || isLoading;

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={isDisabled}
      whileTap={isDisabled ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.1 }}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center font-medium transition-colors select-none',
        'disabled:cursor-not-allowed disabled:opacity-55',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
      ) : (
        LeftIcon && <LeftIcon className="h-4 w-4 shrink-0" />
      )}
      {children}
      {!isLoading && RightIcon && <RightIcon className="h-4 w-4 shrink-0" />}
    </motion.button>
  );
});
