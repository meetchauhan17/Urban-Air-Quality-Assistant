"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import {
  BudgetBand,
  CommuteMode,
  CookingFuel,
  DEFAULT_LOCATION,
  ExerciseHabit,
  HealthCondition,
  HeatingType,
  HomeSchema,
  HomeType,
  HouseholdMember,
  HouseholdSchema,
  LifestyleSchema,
  Location,
  LocationSchema,
  MemberRole,
  Profile,
  roundCoordinate,
} from "@/lib/domain";
import { saveProfile } from "@/lib/storage/profileStore";
import { resolveGeolocationLocation } from "@/lib/location";
import { useAppState } from "@/components/shell";
import {
  Button,
  Callout,
  Card,
  Checkbox,
  Field,
  NumberField,
  RadioGroup,
  Select,
} from "@/components/ui";

const SAMPLE_CITIES: Location[] = [
  { label: "New Delhi, India", latitude: 28.61, longitude: 77.21 },
  { label: "Gurugram, Haryana, India", latitude: 28.46, longitude: 77.03 },
  { label: "Lucknow, Uttar Pradesh, India", latitude: 26.85, longitude: 80.95 },
  { label: "Mumbai, Maharashtra, India", latitude: 19.08, longitude: 72.88 },
  { label: "Bengaluru, Karnataka, India", latitude: 12.97, longitude: 77.59 },
];

const ROLE_OPTIONS = [
  { value: "infant", label: "Infant (under 2)" },
  { value: "child", label: "Child (2–12)" },
  { value: "teen", label: "Teenager (13–17)" },
  { value: "adult", label: "Adult (18–59)" },
  { value: "senior", label: "Older adult (60+)" },
];

const CONDITION_OPTIONS: Array<{ value: HealthCondition; label: string }> = [
  { value: "asthma", label: "Asthma" },
  { value: "copd", label: "COPD / chronic lung condition" },
  { value: "heart", label: "Heart condition" },
  { value: "pregnancy", label: "Pregnancy" },
  { value: "allergy", label: "Respiratory allergies" },
];

interface GeocodeCandidate {
  label: string;
  latitude: number;
  longitude: number;
}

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

  // Step 1: Location
  const [location, setLocation] = useState<Location>(
    profile?.location ?? currentLoc ?? DEFAULT_LOCATION
  );
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<GeocodeCandidate[]>([]);
  const [citySearching, setCitySearching] = useState(false);
  const [cityMsg, setCityMsg] = useState<string | null>(null);

  // Step 2: Household
  const [members, setMembers] = useState<HouseholdMember[]>(
    profile?.household.members ?? [{ role: "adult", conditions: [] }]
  );
  const [hasPets, setHasPets] = useState<boolean>(
    profile?.household.hasPets ?? false
  );

  // Step 3: Home
  const [homeType, setHomeType] = useState<HomeType>(
    profile?.home.type ?? "apartment"
  );
  const [floor, setFloor] = useState<string>(String(profile?.home.floor ?? 2));
  const [roomsCount, setRoomsCount] = useState<string>(
    String(profile?.home.roomsCount ?? 3)
  );
  const [mainRoomAreaSqm, setMainRoomAreaSqm] = useState<string>(
    String(profile?.home.mainRoomAreaSqm ?? 20)
  );
  const [ceilingHeightM, setCeilingHeightM] = useState<string>(
    String(profile?.home.ceilingHeightM ?? 2.7)
  );
  const [windowsFacingRoad, setWindowsFacingRoad] = useState<boolean>(
    profile?.home.windowsFacingRoad ?? false
  );
  const [hasPurifier, setHasPurifier] = useState<boolean>(
    profile?.home.hasPurifier ?? false
  );
  const [purifierCadr, setPurifierCadr] = useState<string>(
    profile?.home.purifierCadrM3h !== undefined
      ? String(profile.home.purifierCadrM3h)
      : ""
  );
  const [hasExhaustFan, setHasExhaustFan] = useState<boolean>(
    profile?.home.hasExhaustFanInKitchen ?? true
  );

  // Step 4: Lifestyle
  const [commuteMode, setCommuteMode] = useState<CommuteMode>(
    profile?.lifestyle.commuteMode ?? "metro"
  );
  const [commuteKm, setCommuteKm] = useState<string>(
    String(profile?.lifestyle.commuteKmOneWay ?? 8)
  );
  const [schoolRun, setSchoolRun] = useState<boolean>(
    profile?.lifestyle.schoolRun ?? false
  );
  const [cookingFuel, setCookingFuel] = useState<CookingFuel>(
    profile?.lifestyle.cookingFuel ?? "lpg"
  );
  const [heating, setHeating] = useState<HeatingType>(
    profile?.lifestyle.heating ?? "none"
  );
  const [exerciseHabit, setExerciseHabit] = useState<ExerciseHabit>(
    profile?.lifestyle.outdoorExerciseHabit ?? "occasional"
  );
  const [dailyOutdoorHours, setDailyOutdoorHours] = useState<string>(
    String(profile?.lifestyle.dailyOutdoorHours ?? 1)
  );
  const [budget, setBudget] = useState<BudgetBand>(
    profile?.lifestyle.budget ?? "medium"
  );

  // Refs to move focus to first invalid field
  const locLabelRef = useRef<HTMLInputElement | null>(null);
  const floorRef = useRef<HTMLInputElement | null>(null);
  const roomsRef = useRef<HTMLInputElement | null>(null);
  const areaRef = useRef<HTMLInputElement | null>(null);
  const ceilingRef = useRef<HTMLInputElement | null>(null);
  const cadrRef = useRef<HTMLInputElement | null>(null);
  const commuteKmRef = useRef<HTMLInputElement | null>(null);
  const outdoorHrsRef = useRef<HTMLInputElement | null>(null);
  const addMemberBtnRef = useRef<HTMLButtonElement | null>(null);

  // Sync if profile loads later
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (profile && !hydratedRef.current) {
      hydratedRef.current = true;
      setLocation(profile.location);
      setMembers(profile.household.members);
      setHasPets(profile.household.hasPets);
      setHomeType(profile.home.type);
      setFloor(String(profile.home.floor));
      setRoomsCount(String(profile.home.roomsCount));
      setMainRoomAreaSqm(String(profile.home.mainRoomAreaSqm));
      setCeilingHeightM(String(profile.home.ceilingHeightM));
      setWindowsFacingRoad(profile.home.windowsFacingRoad);
      setHasPurifier(profile.home.hasPurifier);
      setPurifierCadr(
        profile.home.purifierCadrM3h !== undefined
          ? String(profile.home.purifierCadrM3h)
          : ""
      );
      setHasExhaustFan(profile.home.hasExhaustFanInKitchen);
      setCommuteMode(profile.lifestyle.commuteMode);
      setCommuteKm(String(profile.lifestyle.commuteKmOneWay));
      setSchoolRun(profile.lifestyle.schoolRun);
      setCookingFuel(profile.lifestyle.cookingFuel);
      setHeating(profile.lifestyle.heating);
      setExerciseHabit(profile.lifestyle.outdoorExerciseHabit);
      setDailyOutdoorHours(String(profile.lifestyle.dailyOutdoorHours));
      setBudget(profile.lifestyle.budget);
    }
  }, [profile]);

  const handleCitySearch = async () => {
    const q = cityQuery.trim();
    if (q.length < 2) {
      setCityMsg("Enter at least 2 characters to search.");
      return;
    }
    setCitySearching(true);
    setCityMsg(null);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      if (!res.ok) {
        setCityMsg("City search unavailable right now. Pick a sample city below.");
      } else {
        const data = (await res.json()) as { results?: GeocodeCandidate[] };
        const rows = data.results ?? [];
        setCityResults(rows);
        if (rows.length === 0) {
          setCityMsg("No matching city found. Try a nearby major city.");
        }
      }
    } catch {
      setCityMsg("Unable to reach search. Pick a sample city below.");
    } finally {
      setCitySearching(false);
    }
  };

  const handleGeolocate = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setCityMsg("Geolocation is not supported in this browser.");
      return;
    }
    setCityMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const resolved = await resolveGeolocationLocation(
          pos.coords.latitude,
          pos.coords.longitude
        );
        setLocation(resolved);
        announce(`Location updated to ${resolved.label}.`);
      },
      () => {
        setCityMsg("Could not read browser location. Search or pick a city instead.");
      },
      { timeout: 8000 }
    );
  };

  const mapZodErrors = (
    issues: z.ZodIssue[],
    focusOrder: Array<[string, React.RefObject<HTMLElement | null>]>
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
      const parsed = HomeSchema.safeParse({
        type: homeType,
        floor: Number(floor),
        roomsCount: Number(roomsCount),
        mainRoomAreaSqm: Number(mainRoomAreaSqm),
        ceilingHeightM: Number(ceilingHeightM),
        windowsFacingRoad,
        hasPurifier,
        purifierCadrM3h:
          hasPurifier && purifierCadr.trim() !== ""
            ? Number(purifierCadr)
            : undefined,
        hasExhaustFanInKitchen: hasExhaustFan,
      });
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
      const parsed = LifestyleSchema.safeParse({
        commuteMode,
        commuteKmOneWay: Number(commuteKm),
        schoolRun,
        cookingFuel,
        heating,
        outdoorExerciseHabit: exerciseHabit,
        dailyOutdoorHours: Number(dailyOutdoorHours),
        budget,
      });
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
      home: {
        type: homeType,
        floor: Number(floor),
        roomsCount: Number(roomsCount),
        mainRoomAreaSqm: Number(mainRoomAreaSqm),
        ceilingHeightM: Number(ceilingHeightM),
        windowsFacingRoad,
        hasPurifier,
        purifierCadrM3h:
          hasPurifier && purifierCadr.trim() !== ""
            ? Number(purifierCadr)
            : undefined,
        hasExhaustFanInKitchen: hasExhaustFan,
      },
      lifestyle: {
        commuteMode,
        commuteKmOneWay: Number(commuteKm),
        schoolRun,
        cookingFuel,
        heating,
        outdoorExerciseHabit: exerciseHabit,
        dailyOutdoorHours: Number(dailyOutdoorHours),
        budget,
      },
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
    const demo: Profile = {
      location: { label: "New Delhi, India", latitude: 28.61, longitude: 77.21 },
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
    saveProfile(demo);
    announce("Loaded sample household profile");
    router.push("/today");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold text-ink">
            {profile ? "Edit your household profile" : "Set up your household profile"}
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
          <p className="font-bold">Please fix the following before continuing:</p>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {errorSummary.map((msg, i) => (
              <li key={i}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <Card padding="lg">
        {step === 1 && (
          <fieldset className="space-y-5">
            <legend className="text-xl font-semibold text-ink">
              Step 1 of 4: Your city or area
            </legend>

            <div className="space-y-2">
              <Field
                ref={locLabelRef}
                label="Selected city or area"
                value={location.label}
                onChange={(e) =>
                  setLocation({ ...location, label: e.target.value })
                }
                error={errors.label}
                helperText={`Coordinates saved rounded to ~1 km (${roundCoordinate(
                  location.latitude
                )}, ${roundCoordinate(location.longitude)}).`}
              />
            </div>

            <div className="space-y-2 border-t border-rule pt-4">
              <p className="text-sm font-medium text-ink">
                Search for a city (uses Open-Meteo geocoding)
              </p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[200px] flex-1">
                  <Field
                    label="Search city"
                    value={cityQuery}
                    onChange={(e) => setCityQuery(e.target.value)}
                    placeholder="e.g. Noida, Patna, Ghaziabad"
                  />
                </div>
                <Button
                  variant="secondary"
                  onClick={handleCitySearch}
                  disabled={citySearching}
                >
                  {citySearching ? "Searching…" : "Find city"}
                </Button>
              </div>
              {cityMsg && (
                <p className="text-sm text-secondary">{cityMsg}</p>
              )}
              {cityResults.length > 0 && (
                <ul className="space-y-1.5" aria-label="City search results">
                  {cityResults.map((c, idx) => (
                    <li key={`${c.label}-${idx}`}>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="w-full justify-start text-left"
                        onClick={() => {
                          setLocation(c);
                          setCityResults([]);
                          announce(`Selected ${c.label}`);
                        }}
                      >
                        {c.label}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2 border-t border-rule pt-4">
              <p className="text-sm text-secondary">
                Optional: use your device&apos;s location. Your browser will ask
                for permission; coordinates are rounded to 2 decimal places
                (about 1 km) before saving.
              </p>
              <Button variant="secondary" size="sm" onClick={handleGeolocate}>
                Use my location
              </Button>
            </div>

            <div className="space-y-2 border-t border-rule pt-4">
              <p className="text-sm font-medium text-ink">
                Or pick a sample city:
              </p>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_CITIES.map((c) => (
                  <Button
                    key={c.label}
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setLocation(c);
                      announce(`Selected ${c.label}`);
                    }}
                  >
                    {c.label.split(",")[0]}
                  </Button>
                ))}
              </div>
            </div>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset className="space-y-5">
            <legend className="text-xl font-semibold text-ink">
              Step 2 of 4: Household members
            </legend>
            <p className="text-sm text-secondary">
              Include everyone living in your home so sensitive-group thresholds
              adjust automatically (no names needed).
            </p>

            <div className="space-y-4">
              {members.map((member, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-lg border border-rule bg-ground p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">
                      Member {idx + 1}
                    </span>
                    {members.length > 1 && (
                      <Button
                        variant="quiet"
                        size="sm"
                        onClick={() =>
                          setMembers((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        Remove member {idx + 1}
                      </Button>
                    )}
                  </div>

                  <Select
                    label={`Age group for member ${idx + 1}`}
                    value={member.role}
                    options={ROLE_OPTIONS}
                    onChange={(e) => {
                      const role = e.target.value as MemberRole;
                      setMembers((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, role } : m))
                      );
                    }}
                  />

                  <div className="space-y-1">
                    <p className="text-sm font-medium text-ink">
                      Health sensitivities (if any)
                    </p>
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {CONDITION_OPTIONS.map((cond) => {
                        const checked = member.conditions.includes(cond.value);
                        return (
                          <Checkbox
                            key={cond.value}
                            label={cond.label}
                            checked={checked}
                            onChange={(e) => {
                              const nextChecked = e.target.checked;
                              setMembers((prev) =>
                                prev.map((m, i) => {
                                  if (i !== idx) return m;
                                  const nextConds = nextChecked
                                    ? [...m.conditions, cond.value]
                                    : m.conditions.filter((c) => c !== cond.value);
                                  return { ...m, conditions: nextConds };
                                })
                              );
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {members.length < 12 && (
              <Button
                ref={addMemberBtnRef}
                variant="secondary"
                onClick={() =>
                  setMembers((prev) => [
                    ...prev,
                    { role: "child", conditions: [] },
                  ])
                }
              >
                Add another household member
              </Button>
            )}

            <Checkbox
              label="We have indoor pets (dogs, cats, or birds)"
              checked={hasPets}
              onChange={(e) => setHasPets(e.target.checked)}
              helperText="Helps remind you about pet dander and floor dust."
            />
          </fieldset>
        )}

        {step === 3 && (
          <fieldset className="space-y-4">
            <legend className="text-xl font-semibold text-ink">
              Step 3 of 4: Your home
            </legend>

            <RadioGroup
              name="home-type"
              legend="Home type"
              value={homeType}
              onChange={(v) => setHomeType(v as HomeType)}
              options={[
                { value: "apartment", label: "Apartment / flat" },
                { value: "independent-house", label: "Independent house" },
              ]}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <NumberField
                ref={floorRef}
                label="Floor number"
                min={0}
                max={60}
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                error={errors.floor}
                helperText="0 for ground floor."
              />
              <NumberField
                ref={roomsRef}
                label="Number of rooms"
                min={1}
                max={10}
                value={roomsCount}
                onChange={(e) => setRoomsCount(e.target.value)}
                error={errors.roomsCount}
              />
              <NumberField
                ref={areaRef}
                label="Main bedroom or living area"
                unit="sqm"
                min={5}
                max={80}
                value={mainRoomAreaSqm}
                onChange={(e) => setMainRoomAreaSqm(e.target.value)}
                error={errors.mainRoomAreaSqm}
                helperText="Used to calculate required purifier airflow."
              />
              <NumberField
                ref={ceilingRef}
                label="Ceiling height"
                unit="m"
                step="0.1"
                min={2}
                max={4}
                value={ceilingHeightM}
                onChange={(e) => setCeilingHeightM(e.target.value)}
                error={errors.ceilingHeightM}
                helperText="Typical urban ceiling is 2.7 to 3.0 m."
              />
            </div>

            <Checkbox
              label="Main windows face a busy road"
              checked={windowsFacingRoad}
              onChange={(e) => setWindowsFacingRoad(e.target.checked)}
            />
            <Checkbox
              label="Kitchen has a working exhaust fan or chimney"
              checked={hasExhaustFan}
              onChange={(e) => setHasExhaustFan(e.target.checked)}
            />
            <Checkbox
              label="We own a HEPA air purifier"
              checked={hasPurifier}
              onChange={(e) => setHasPurifier(e.target.checked)}
            />

            {hasPurifier && (
              <NumberField
                ref={cadrRef}
                label="Purifier CADR (if known)"
                unit="m³/h"
                min={0}
                max={1000}
                value={purifierCadr}
                onChange={(e) => setPurifierCadr(e.target.value)}
                error={errors.purifierCadrM3h}
                helperText="CADR (Clean Air Delivery Rate) is how many cubic metres of filtered air a purifier delivers per hour. Leave blank if unsure."
              />
            )}
          </fieldset>
        )}

        {step === 4 && (
          <fieldset className="space-y-4">
            <legend className="text-xl font-semibold text-ink">
              Step 4 of 4: Daily lifestyle
            </legend>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Main commute mode"
                value={commuteMode}
                onChange={(e) => setCommuteMode(e.target.value as CommuteMode)}
                options={[
                  { value: "metro", label: "Metro / local train" },
                  { value: "bus", label: "City bus" },
                  { value: "car", label: "Private car" },
                  { value: "two-wheeler", label: "Two-wheeler / scooter" },
                  { value: "walk", label: "Walk" },
                  { value: "cycle", label: "Cycle" },
                  { value: "work-from-home", label: "Work from home" },
                ]}
              />
              <NumberField
                ref={commuteKmRef}
                label="One-way commute distance"
                unit="km"
                min={0}
                max={100}
                value={commuteKm}
                onChange={(e) => setCommuteKm(e.target.value)}
                error={errors.commuteKmOneWay}
                helperText="Enter 0 if you work from home."
              />
              <Select
                label="Main cooking fuel"
                value={cookingFuel}
                onChange={(e) => setCookingFuel(e.target.value as CookingFuel)}
                options={[
                  { value: "lpg", label: "LPG cylinder" },
                  { value: "piped-gas", label: "Piped natural gas" },
                  { value: "induction", label: "Electric induction" },
                  { value: "biomass", label: "Wood, dung, or crop biomass" },
                ]}
              />
              <Select
                label="Winter home heating"
                value={heating}
                onChange={(e) => setHeating(e.target.value as HeatingType)}
                options={[
                  { value: "none", label: "No heater used" },
                  { value: "electric", label: "Electric heater / blower" },
                  { value: "gas", label: "Gas heater" },
                  { value: "wood-or-coal", label: "Wood or coal brazier" },
                ]}
              />
              <Select
                label="Outdoor exercise habit"
                value={exerciseHabit}
                onChange={(e) =>
                  setExerciseHabit(e.target.value as ExerciseHabit)
                }
                options={[
                  { value: "none", label: "Rarely / indoors only" },
                  { value: "occasional", label: "Occasional outdoor walks" },
                  { value: "daily", label: "Daily outdoor walk or run" },
                ]}
              />
              <NumberField
                ref={outdoorHrsRef}
                label="Average time outdoors per day"
                unit="hours"
                step="0.5"
                min={0}
                max={12}
                value={dailyOutdoorHours}
                onChange={(e) => setDailyOutdoorHours(e.target.value)}
                error={errors.dailyOutdoorHours}
              />
            </div>

            <Checkbox
              label="Someone in our home travels to school daily"
              checked={schoolRun}
              onChange={(e) => setSchoolRun(e.target.checked)}
            />

            <RadioGroup
              name="budget"
              legend="Budget comfort for air improvements"
              value={budget}
              onChange={(v) => setBudget(v as BudgetBand)}
              helperText="We never suggest purchases outside your comfort band."
              options={[
                {
                  value: "low",
                  label: "Low / zero-cost focus",
                  helperText: "Prioritises free habits and low-cost sealing.",
                },
                {
                  value: "medium",
                  label: "Medium",
                  helperText: "Includes draught sealing, masks, or mid-cost upgrades.",
                },
                {
                  value: "high",
                  label: "Flexible",
                  helperText: "Includes HEPA purifiers or appliance switches.",
                },
              ]}
            />
          </fieldset>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-ink">
              Review your profile before saving
            </h2>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg border border-rule bg-ground p-3">
                <dt className="font-semibold text-ink">Location</dt>
                <dd className="text-secondary">
                  {location.label} ({roundCoordinate(location.latitude)},{" "}
                  {roundCoordinate(location.longitude)})
                </dd>
              </div>
              <div className="rounded-lg border border-rule bg-ground p-3">
                <dt className="font-semibold text-ink">Household</dt>
                <dd className="text-secondary">
                  {members.length} member(s):{" "}
                  {members.map((m) => m.role).join(", ")}
                  {hasPets ? " · with pets" : ""}
                </dd>
              </div>
              <div className="rounded-lg border border-rule bg-ground p-3">
                <dt className="font-semibold text-ink">Home</dt>
                <dd className="text-secondary">
                  {homeType}, floor {floor}, {roomsCount} rooms, main room{" "}
                  {mainRoomAreaSqm} sqm × {ceilingHeightM} m
                </dd>
              </div>
              <div className="rounded-lg border border-rule bg-ground p-3">
                <dt className="font-semibold text-ink">Lifestyle</dt>
                <dd className="text-secondary">
                  Commute: {commuteMode} ({commuteKm} km), cooking:{" "}
                  {cookingFuel}, heating: {heating}, budget: {budget}
                </dd>
              </div>
            </dl>
          </div>
        )}

        {/* Navigation buttons */}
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
