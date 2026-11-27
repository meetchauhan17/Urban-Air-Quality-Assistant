import React from "react";

export interface StatProps {
  label: string;
  value: string | number;
  unit?: string;
  note?: string;
  className?: string;
}

export function Stat({ label, value, unit, note, className = "" }: StatProps) {
  return (
    <div
      className={`rounded-card border border-rule bg-surface p-4 ${className}`}
    >
      <p className="text-sm font-medium text-secondary">{label}</p>
      <p className="mt-1 text-2xl font-bold text-ink">
        {value}
        {unit ? (
          <span className="ml-1.5 text-base font-normal text-secondary">
            {unit}
          </span>
        ) : null}
      </p>
      {note ? <p className="mt-1 text-sm text-secondary">{note}</p> : null}
    </div>
  );
}
