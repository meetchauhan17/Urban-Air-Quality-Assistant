"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button, Callout } from "@/components/ui";
import { useAppState } from "@/components/shell/AppStateProvider";
import { saveProfile } from "@/lib/storage/profileStore";
import { Profile } from "@/lib/domain";

const DEMO_PROFILE: Profile = {
  location: {
    label: "New Delhi, India",
    latitude: 28.61,
    longitude: 77.21,
  },
  household: {
    members: [
      { role: "adult", conditions: [] },
      { role: "child", conditions: ["asthma"] },
      { role: "adult", conditions: [] },
    ],
    hasPets: false,
  },
  home: {
    type: "apartment",
    floor: 3,
    roomsCount: 3,
    mainRoomAreaSqm: 22,
    ceilingHeightM: 2.7,
    windowsFacingRoad: true,
    hasPurifier: true,
    purifierCadrM3h: 220,
    hasExhaustFanInKitchen: true,
  },
  lifestyle: {
    commuteMode: "metro",
    commuteKmOneWay: 8,
    schoolRun: true,
    cookingFuel: "lpg",
    heating: "none",
    outdoorExerciseHabit: "daily",
    dailyOutdoorHours: 1.5,
    budget: "medium",
  },
  updatedAt: new Date().toISOString(),
};

export function RequireProfile({ children }: { children: React.ReactNode }) {
  const { hasProfile, announce } = useAppState();
  const [guestBypass, setGuestBypass] = useState(false);

  const handleLoadDemo = () => {
    saveProfile(DEMO_PROFILE);
    announce("Loaded sample household profile with child asthma sensitivity.");
    window.location.reload();
  };

  if (!hasProfile && !guestBypass) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 py-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Personalise your advice
          </h1>
          <p className="text-secondary">
            Urban air guidance is much more accurate when tuned to your household&apos;s
            sensitivities, room sizes, and daily commute.
          </p>
        </div>

        <Callout tone="info" title="Explore with sample data or customize">
          <p className="mb-4">
            You can load a ready-made sample family profile in one click, continue in
            guest preview mode, or complete the 1-minute setup wizard.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={handleLoadDemo}>
              Load Sample Profile (1-Click Demo)
            </Button>
            <Button variant="secondary" onClick={() => setGuestBypass(true)}>
              Continue in Guest Mode
            </Button>
            <Link
              href="/setup"
              className="inline-flex min-h-[44px] items-center rounded-[0px] border border-rule bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-alt-surface"
            >
              Start Setup Wizard
            </Link>
          </div>
        </Callout>
      </div>
    );
  }

  return <>{children}</>;
}

