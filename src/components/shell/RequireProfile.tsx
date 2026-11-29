"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui";
import { useAppState } from "@/components/shell/AppStateProvider";
import { saveProfile } from "@/lib/storage/profileStore";
import { createDemoProfile } from "@/lib/domain";

export function RequireProfile({ children }: { children: React.ReactNode }) {
  const { hasProfile, announce } = useAppState();

  const handleLoadDemo = () => {
    saveProfile(createDemoProfile());
    announce("Loaded sample household profile with child asthma sensitivity.");
  };

  return (
    <div className="space-y-6">
      {!hasProfile && (
        <aside
          aria-label="Personalise household profile"
          className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-rule bg-alt-surface/60 px-5 py-4"
        >
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-ink">
              Showing general adult guidance
            </p>
            <p className="text-xs text-secondary">
              Tailor thresholds for children, asthma, room CADR, and commute in
              1 minute (saved locally on your device).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="secondary" size="sm" onClick={handleLoadDemo}>
              Load Demo Family
            </Button>
            <Link
              href="/setup"
              className="inline-flex min-h-[40px] items-center justify-center rounded-[0px] bg-primary px-4 py-2 text-xs font-semibold text-primary-ink hover:bg-primary-hover"
            >
              Personalise Profile →
            </Link>
          </div>
        </aside>
      )}
      {children}
    </div>
  );
}
