"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import {
  DEFAULT_LOCATION,
  HomeSchema,
  HouseholdMember,
  HouseholdSchema,
  LifestyleSchema,
  Location,
  LocationSchema,
  Profile,
  createDemoProfile,
  roundCoordinate,
} from "@/lib/domain";
import { saveProfile } from "@/lib/storage/profileStore";
import { useAppState } from "@/components/shell";
import { Button, Callout, Card } from "@/components/ui";
import {
  HomeFormValues,
  HomeStep,
  HouseholdStep,
  LifestyleFormValues,
  LifestyleStep,
  LocationStep,
  ReviewStep,
  buildHomeInput,
  buildLifestyleInput,
  initialHomeForm,
  initialLifestyleForm,
} from "@/components/setup";

export default function SetupPage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-4 text-secondary">Loading profile setup…</div>
      }
    >
      <SetupWizard />
    </React.Suspense>
  );
}

function SetupWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromRoute = searchParams.get("from");
  const { profile, location: currentLoc, announce } = useAppState();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorSummary, setErrorSummary] = useState<string[]>([]);

  const [location, setLocation] = useState<Location>(
    profile?.location ?? currentLoc ?? DEFAULT_LOCATION,
  );
  const [members, setMembers] = useState<HouseholdMember[]>(
    profile?.household.members ?? [{ role: "adult", conditions: [] }],
  );
  const [hasPets, setHasPets] = useState<boolean>(
    profile?.household.hasPets ?? false,
  );
  const [homeForm, setHomeForm] = useState<HomeFormValues>(() =>
    initialHomeForm(profile),
  );
  const [lifestyleForm, setLifestyleForm] = useState<LifestyleFormValues>(() =>
    initialLifestyleForm(profile),
  );

  const locLabelRef = useRef<HTMLInputElement>(null);
  const addMemberBtnRef = useRef<HTMLButtonElement>(null);
  const floorRef = useRef<HTMLInputElement>(null);
  const roomsRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLInputElement>(null);
  const ceilingRef = useRef<HTMLInputElement>(null);
  const cadrRef = useRef<HTMLInputElement>(null);
  const commuteKmRef = useRef<HTMLInputElement>(null);
  const outdoorHrsRef = useRef<HTMLInputElement>(null);

  const hydratedRef = useRef(false);
  useEffect(() => {
    if (profile && !hydratedRef.current) {
      hydratedRef.current = true;
      setLocation(profile.location);
      setMembers(profile.household.members);
      setHasPets(profile.household.hasPets);
      setHomeForm(initialHomeForm(profile));
      setLifestyleForm(initialLifestyleForm(profile));
    }
  }, [profile]);

  const mapZodErrors = (
    issues: z.ZodIssue[],
    focusOrder: Array<[string, React.RefObject<HTMLElement | null>]>,
  ) => {
    const fieldMap: Record<string, string> = {};
    const messages: string[] = [];
    for (const issue of issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldMap[key]) fieldMap[key] = issue.message;
      messages.push(issue.message);
    }
    setErrors(fieldMap);
    setErrorSummary(messages);
    for (const [k, ref] of focusOrder) {
      if (fieldMap[k] && ref.current) {
        ref.current.focus();
        break;
      }
    }
  };

  const handleNext = () => {
    setErrors({});
    setErrorSummary([]);

    if (step === 1) {
      const parsed = LocationSchema.safeParse(location);
      if (!parsed.success) {
        mapZodErrors(parsed.error.issues, [["label", locLabelRef]]);
        return;
      }
      setLocation(parsed.data);
      setStep(2);
      return;
    }

    if (step === 2) {
      const parsed = HouseholdSchema.safeParse({ members, hasPets });
      if (!parsed.success) {
        mapZodErrors(parsed.error.issues, [["members", addMemberBtnRef]]);
        return;
      }
      setStep(3);
      return;
    }

    if (step === 3) {
      const parsed = HomeSchema.safeParse(buildHomeInput(homeForm));
      if (!parsed.success) {
        mapZodErrors(parsed.error.issues, [
          ["floor", floorRef],
          ["roomsCount", roomsRef],
          ["mainRoomAreaSqm", areaRef],
          ["ceilingHeightM", ceilingRef],
          ["purifierCadrM3h", cadrRef],
        ]);
        return;
      }
      setStep(4);
      return;
    }

    if (step === 4) {
      const parsed = LifestyleSchema.safeParse(
        buildLifestyleInput(lifestyleForm),
      );
      if (!parsed.success) {
        mapZodErrors(parsed.error.issues, [
          ["commuteKmOneWay", commuteKmRef],
          ["dailyOutdoorHours", outdoorHrsRef],
        ]);
        return;
      }
      setStep(5);
    }
  };

  const handleSaveProfile = () => {
    const full: Profile = {
      location: {
        label: location.label.trim(),
        latitude: roundCoordinate(location.latitude),
        longitude: roundCoordinate(location.longitude),
      },
      household: { members, hasPets },
      home: buildHomeInput(homeForm),
      lifestyle: buildLifestyleInput(lifestyleForm),
      updatedAt: new Date().toISOString(),
    };

    const res = saveProfile(full);
    if (!res.ok) {
      setErrorSummary([res.error]);
      return;
    }
    announce("Profile saved");
    router.push("/today");
  };

  const handleLoadDemo = () => {
    saveProfile(createDemoProfile());
    announce("Loaded sample household profile");
    router.push("/today");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold text-ink">
            {profile
              ? "Edit your household profile"
              : "Set up your household profile"}
          </h1>
          <Button variant="secondary" size="sm" onClick={handleLoadDemo}>
            1-Click Demo Profile
          </Button>
        </div>
        <p className="prose-width text-secondary">
          Saved only in this browser on your device. We never ask for names or
          street addresses.
        </p>
      </div>

      {fromRoute && !profile && (
        <Callout tone="info" title="Setup needed first">
          <p>
            Please complete this quick 4-step setup so we can personalise{" "}
            {fromRoute} for your household and home.
          </p>
        </Callout>
      )}

      <p className="text-sm font-semibold text-primary">
        {step <= 4 ? `Step ${step} of 4` : "Review and save"}
      </p>

      {errorSummary.length > 0 && (
        <div
          role="alert"
          className="rounded-card border-2 border-aqi-unhealthy-border bg-aqi-unhealthy-bg p-4 text-aqi-unhealthy-text"
        >
          <p className="font-bold">
            Please fix the following before continuing:
          </p>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {errorSummary.map((msg, i) => (
              <li key={i}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <Card padding="lg">
        {step === 1 && (
          <LocationStep
            location={location}
            onChange={setLocation}
            labelError={errors.label}
            labelRef={locLabelRef}
            announce={announce}
          />
        )}

        {step === 2 && (
          <HouseholdStep
            members={members}
            hasPets={hasPets}
            onMembersChange={setMembers}
            onHasPetsChange={setHasPets}
            addMemberBtnRef={addMemberBtnRef}
          />
        )}

        {step === 3 && (
          <HomeStep
            values={homeForm}
            onChange={setHomeForm}
            errors={errors}
            refs={{ floorRef, roomsRef, areaRef, ceilingRef, cadrRef }}
          />
        )}

        {step === 4 && (
          <LifestyleStep
            values={lifestyleForm}
            onChange={setLifestyleForm}
            errors={errors}
            refs={{ commuteKmRef, outdoorHrsRef }}
          />
        )}

        {step === 5 && (
          <ReviewStep
            location={location}
            members={members}
            hasPets={hasPets}
            home={homeForm}
            lifestyle={lifestyleForm}
          />
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
          {step > 1 ? (
            <Button
              variant="secondary"
              onClick={() => {
                setErrors({});
                setErrorSummary([]);
                setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5);
              }}
            >
              Back
            </Button>
          ) : (
            <span />
          )}

          {step <= 4 ? (
            <Button variant="primary" onClick={handleNext}>
              {step === 4 ? "Review profile" : "Next step"}
            </Button>
          ) : (
            <Button variant="primary" onClick={handleSaveProfile}>
              Save profile &amp; view Today&apos;s plan
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
