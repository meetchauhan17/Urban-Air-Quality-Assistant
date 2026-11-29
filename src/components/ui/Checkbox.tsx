import React, { useId } from "react";

export interface CheckboxProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "id" | "type"
> {
  id?: string;
  label: string;
  helperText?: string;
  error?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox(
    { id: providedId, label, helperText, error, className = "", ...props },
    ref,
  ) {
    const autoId = useId();
    const id = providedId ?? autoId;
    const helperId = helperText ? `${id}-helper` : undefined;
    const errorId = error ? `${id}-error` : undefined;
    const describedBy =
      [errorId, helperId].filter(Boolean).join(" ") || undefined;

    return (
      <div className={`flex flex-col gap-1 ${className}`}>
        <label
          htmlFor={id}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-3 text-base text-ink"
        >
          <input
            ref={ref}
            id={id}
            type="checkbox"
            aria-invalid={error ? "true" : undefined}
            aria-describedby={describedBy}
            className="h-5 w-5 shrink-0 rounded border-rule text-primary accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            {...props}
          />
          <span className="font-medium">{label}</span>
        </label>
        {helperText && (
          <p id={helperId} className="pl-8 text-sm text-secondary">
            {helperText}
          </p>
        )}
        {error && (
          <p
            id={errorId}
            role="alert"
            className="pl-8 text-sm font-medium text-aqi-unhealthy-text"
          >
            {error}
          </p>
        )}
      </div>
    );
  },
);
