import React from "react";

export interface DisclosureProps {
  summary: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  className = "",
}: DisclosureProps) {
  return (
    <details
      open={defaultOpen}
      className={`rounded-card border border-rule bg-surface px-4 py-3 ${className}`}
    >
      <summary className="min-h-[44px] cursor-pointer select-none py-1.5 font-medium text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        {summary}
      </summary>
      <div className="mt-2 border-t border-rule pt-3 text-base text-secondary">
        {children}
      </div>
    </details>
  );
}
