import React, { useId } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  "id"
> {
  id?: string;
  label: string;
  options: SelectOption[];
  helperText?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      id: providedId,
      label,
      options,
      helperText,
      error,
      className = "",
      ...props
    },
    ref,
  ) {
    const autoId = useId();
    const id = providedId ?? autoId;
    const helperId = helperText ? `${id}-helper` : undefined;
    const errorId = error ? `${id}-error` : undefined;
    const describedBy =
      [errorId, helperId].filter(Boolean).join(" ") || undefined;

    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor={id} className="font-medium text-ink text-base">
          {label}
        </label>
        {helperText && (
          <p id={helperId} className="text-sm text-secondary">
            {helperText}
          </p>
        )}
        <select
          ref={ref}
          id={id}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={`min-h-[44px] w-full max-w-full min-w-0 rounded-lg border px-3 py-2 text-base text-ink bg-surface transition-colors duration-fast focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
            error ? "border-aqi-unhealthy-border" : "border-rule"
          } ${className}`}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && (
          <p
            id={errorId}
            role="alert"
            className="text-sm font-medium text-aqi-unhealthy-text"
          >
            {error}
          </p>
        )}
      </div>
    );
  },
);
