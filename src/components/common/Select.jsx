import { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export const Select = forwardRef(function Select(
  {
    label,
    error,
    helperText,
    options = [],
    placeholder,
    required = false,
    className,
    containerClassName,
    id,
    children,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-medium text-primary sm:text-sm"
        >
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </label>
      )}

      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          required={required}
          aria-invalid={Boolean(error)}
          className={cn(
            'min-h-10 w-full cursor-pointer appearance-none rounded-lg border bg-surface py-2 pr-9 pl-3 text-sm text-text transition-colors',
            'focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15',
            'disabled:cursor-not-allowed disabled:bg-bg-subtle disabled:text-text-muted',
            error
              ? 'border-danger focus:border-danger focus:ring-danger/15'
              : 'border-border-strong hover:border-text-muted',
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.length > 0
            ? options.map((opt) => {
                const optionValue = typeof opt === 'object' ? opt.value : opt;
                const optionLabel = typeof opt === 'object' ? opt.label : opt;
                return (
                  <option key={optionValue} value={optionValue}>
                    {optionLabel}
                  </option>
                );
              })
            : children}
        </select>

        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-text-muted" />
      </div>

      {error && <p className="text-xs font-medium text-danger">{error}</p>}
      {!error && helperText && (
        <p className="text-xs text-text-muted">{helperText}</p>
      )}
    </div>
  );
});
