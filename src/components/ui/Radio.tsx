import React, { useId } from "react";

export interface RadioOption {
  value: string;
  label: string;
  helperText?: string;
}

export interface RadioGroupProps {
  name: string;
  legend: string;
  options: RadioOption[];
  value: string;
  onChange: (value: string) => void;
  helperText?: string;
  error?: string;
}

export function RadioGroup({
  name,
  legend,
  options,
  value,
  onChange,
  helperText,
  error,
}: RadioGroupProps) {
  const baseId = useId();
  const helperId = helperText ? `${baseId}-helper` : undefined;
  const errorId = error ? `${baseId}-error` : undefined;
  const describedBy =
    [errorId, helperId].filter(Boolean).join(" ") || undefined;

  return (
    <fieldset
      aria-describedby={describedBy}
      className="flex min-w-0 flex-col gap-2"
    >
      <legend className="text-base font-medium text-ink">{legend}</legend>
      {helperText && (
        <p id={helperId} className="text-sm text-secondary">
          {helperText}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        {options.map((opt) => {
          const optId = `${baseId}-${opt.value}`;
          return (
            <label
              key={opt.value}
              htmlFor={optId}
              className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-rule bg-surface px-3 py-2.5 hover:bg-ground"
            >
              <input
                id={optId}
                type="radio"
                name={name}
                value={opt.value}
                checked={value === opt.value}
                onChange={() => onChange(opt.value)}
                className="mt-1 h-4 w-4 shrink-0 accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              />
              <span className="flex flex-col">
                <span className="font-medium text-ink">{opt.label}</span>
                {opt.helperText && (
                  <span className="text-sm text-secondary">
                    {opt.helperText}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-sm font-medium text-aqi-unhealthy-text"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
