import React from "react";

export type CalloutTone = "info" | "caution" | "warning";

export interface CalloutProps {
  tone?: CalloutTone;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const toneConfig: Record<
  CalloutTone,
  { container: string; label: string; icon: React.ReactNode }
> = {
  info: {
    container: "border-primary bg-ground text-ink",
    label: "Information",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-primary"
      >
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="2" />
        <line
          x1="10"
          y1="9"
          x2="10"
          y2="14"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="10" cy="6" r="1" fill="currentColor" />
      </svg>
    ),
  },
  caution: {
    container:
      "border-aqi-moderate-border bg-aqi-moderate-bg text-aqi-moderate-text",
    label: "Caution",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        className="mt-0.5 shrink-0"
      >
        <polygon
          points="10,2 18,17 2,17"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line
          x1="10"
          y1="8"
          x2="10"
          y2="12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="10" cy="14.5" r="1" fill="currentColor" />
      </svg>
    ),
  },
  warning: {
    container:
      "border-aqi-unhealthy-border bg-aqi-unhealthy-bg text-aqi-unhealthy-text",
    label: "Warning",
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        className="mt-0.5 shrink-0"
      >
        <polygon
          points="6,2 14,2 18,6 18,14 14,18 6,18 2,14 2,6"
          stroke="currentColor"
          strokeWidth="2"
        />
        <line
          x1="10"
          y1="6.5"
          x2="10"
          y2="11.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="10" cy="14.2" r="1" fill="currentColor" />
      </svg>
    ),
  },
};

export function Callout({
  tone = "info",
  title,
  children,
  className = "",
}: CalloutProps) {
  const cfg = toneConfig[tone];
  return (
    <div
      className={`print-card rounded-card border-l-4 border border-rule p-4 ${cfg.container} ${className}`}
    >
      <div className="flex items-start gap-3">
        {cfg.icon}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-bold uppercase tracking-wide">
            {cfg.label}
            {title ? `: ${title}` : ""}
          </p>
          <div className="text-base leading-relaxed">{children}</div>
        </div>
      </div>
    </div>
  );
}
