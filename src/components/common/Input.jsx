import { forwardRef, useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/utils/cn';

export const Input = forwardRef(function Input(
  {
    label,
    error,
    helperText,
    leftIcon: LeftIcon,
    rightElement,
    type = 'text',
    showPasswordToggle,
    required = false,
    className,
    containerClassName,
    id,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const [showPassword, setShowPassword] = useState(false);

  const isPasswordField =
    type === 'password' && (showPasswordToggle === undefined ? true : showPasswordToggle);
  const resolvedType = isPasswordField ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-primary sm:text-sm"
        >
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        {LeftIcon && (
          <LeftIcon className="pointer-events-none absolute left-3 h-4 w-4 text-text-muted" />
        )}

        <input
          ref={ref}
          id={inputId}
          type={resolvedType}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined
          }
          className={cn(
            'min-h-10 w-full rounded-lg border bg-surface px-3 py-2 text-sm text-text transition-colors',
            'placeholder:text-text-muted',
            'focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15',
            'disabled:cursor-not-allowed disabled:bg-bg-subtle disabled:text-text-muted',
            error
              ? 'border-danger focus:border-danger focus:ring-danger/15'
              : 'border-border-strong hover:border-text-muted',
            LeftIcon && 'pl-9',
            (isPasswordField || rightElement) && 'pr-10',
            className
          )}
          {...props}
        />

        {isPasswordField && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 rounded-md p-1 text-text-muted transition-colors hover:bg-bg-subtle hover:text-text"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        )}

        {!isPasswordField && rightElement && (
          <div className="absolute right-2.5 flex items-center">{rightElement}</div>
        )}
      </div>

      {error && (
        <p id={`${inputId}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p id={`${inputId}-helper`} className="text-xs text-text-muted">
          {helperText}
        </p>
      )}
    </div>
  );
});

export const Textarea = forwardRef(function Textarea(
  {
    label,
    error,
    helperText,
    required = false,
    rows = 3,
    className,
    containerClassName,
    id,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const textareaId = id || generatedId;

  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-xs font-medium text-primary sm:text-sm"
        >
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </label>
      )}

      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        className={cn(
          'w-full rounded-lg border bg-surface px-3 py-2 text-sm text-text transition-colors',
          'placeholder:text-text-muted',
          'focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15',
          'disabled:cursor-not-allowed disabled:bg-bg-subtle disabled:text-text-muted',
          error
            ? 'border-danger focus:border-danger focus:ring-danger/15'
            : 'border-border-strong hover:border-text-muted',
          className
        )}
        {...props}
      />

      {error && <p className="text-xs font-medium text-danger">{error}</p>}
      {!error && helperText && (
        <p className="text-xs text-text-muted">{helperText}</p>
      )}
    </div>
  );
});
