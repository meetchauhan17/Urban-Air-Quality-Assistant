import React, { useId } from "react";

export interface NumberFieldProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "id" | "type"
> {
  id?: string;
  label: string;
  helperText?: string;
  error?: string;
  unit?: string;
}

export const NumberField = React.forwardRef<HTMLInputElement, NumberFieldProps>(
  function NumberField(
    {
      id: providedId,
      label,
      helperText,
      error,
      unit,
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
          {unit ? (
            <span className="ml-1.5 text-sm font-normal text-secondary">
              ({unit})
            </span>
          ) : null}
        </label>
        {helperText && (
          <p id={helperId} className="text-sm text-secondary">
            {helperText}
          </p>
        )}
        <input
          ref={ref}
          id={id}
          type="number"
          inputMode="decimal"
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={`min-h-[44px] w-full rounded-lg border px-3 py-2 text-base text-ink bg-surface transition-colors duration-fast focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
            error ? "border-aqi-unhealthy-border" : "border-rule"
          } ${className}`}
          {...props}
        />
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
