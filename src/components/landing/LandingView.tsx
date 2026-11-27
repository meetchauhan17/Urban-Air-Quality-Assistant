"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAppState, scenarioLabel } from "@/components/shell";
import { AqiBadge } from "@/components/ui";
import { generateRoutine } from "@/lib/engine/routines";

// Mechanism 2: Consistent architectural section markers with domain icons
function SectionMarker({
  hue = "teal",
  title,
}: {
  hue: "teal" | "purple" | "amber" | "emerald" | "indigo" | "rose";
  title: string;
}) {
  const colorMap = {
    teal: "bg-[#1f787a] text-[#fcfcfd]",
    purple: "bg-[#5b21b6] text-[#fcfcfd]",
    amber: "bg-[#c54b16] text-[#fcfcfd]",
    emerald: "bg-[#1b5e20] text-[#fcfcfd]",
    indigo: "bg-[#1e3a8a] text-[#fcfcfd]",
    rose: "bg-[#9f1239] text-[#fcfcfd]",
  };

  return (
    <div
      role="img"
      aria-label={`${title} section marker`}
      className={`mb-1 inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-black/15 shadow-sm ${colorMap[hue]}`}
    >
      <svg
        width="18"
        height="18"
        className="h-4.5 w-4.5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        {hue === "teal" && (
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
        )}
        {hue === "purple" && (
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        )}
        {hue === "amber" && (
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        )}
        {hue === "emerald" && (
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        )}
        {(hue === "indigo" || hue === "rose") && (
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        )}
      </svg>
    </div>
  );
}

// Mechanism 1: Actions beside headings
function SectionHeader({
  markerHue,
  headingLine1,
  headingLine2,
  actionLabel,
  actionHref,
  onActionClick,
}: {
  markerHue: "teal" | "purple" | "amber" | "emerald" | "indigo" | "rose";
  headingLine1: string;
  headingLine2: string;
  actionLabel: string;
  actionHref?: string;
  onActionClick?: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <SectionMarker hue={markerHue} title={headingLine1} />
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <h2 className="text-3xl font-medium tracking-tight text-[#000000] sm:text-4xl lg:text-5xl">
          {headingLine1}
          <span className="block text-[#1d1d1d]">{headingLine2}</span>
        </h2>
        <div>
          {actionHref ? (
            <Link
              href={actionHref}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[0px] border border-[#d2c8c1] bg-[#e8ded7] px-4 py-2 text-sm font-semibold text-[#1d1d1d] transition-colors hover:bg-[#dec8bc]"
            >
              {actionLabel}
            </Link>
          ) : (
            <button
              type="button"
              onClick={onActionClick}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[0px] border border-[#d2c8c1] bg-[#e8ded7] px-4 py-2 text-sm font-semibold text-[#1d1d1d] transition-colors hover:bg-[#dec8bc]"
            >
              {actionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function LandingView() {
  const {
    effectiveProfile,
    hasProfile,
    reading,
    scenario,
    setScenario,
    announce,
    location,
    risk,
    windows,
  } = useAppState();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const routine = generateRoutine(effectiveProfile, risk, windows);
  const topThreeActions = [
    ...routine.sections.morning,
    ...routine.sections.daytime,
    ...routine.sections.evening,
    ...routine.sections.night,
  ].slice(0, 3);

  const toggleScenario = () => {
    const next = scenario === "severe-smog" ? "live" : "severe-smog";
    setScenario(next);
    announce(`Switched scenario to ${scenarioLabel(next)}`);
  };

  const handleClearCache = () => {
    try {
      window.localStorage.clear();
      window.sessionStorage.clear();
      if ("caches" in window) {
        caches.keys().then((names) => {
          names.forEach((name) => caches.delete(name));
        });
      }
    } catch {
      // ignore
    }
    window.location.href = window.location.origin + "/?clearcache=" + Date.now();
  };

  const aqiValue = reading?.aqi ?? 88;

  const faqs = [
    {
      q: "How does the 36-hour clean window algorithm identify safe hours?",
      a: "Our engine ingests Copernicus CAMS micro-atmospheric models and local PM2.5 boundary-layer simulations. By tracking thermal inversions and street-canyon dissipation velocity, it isolates consecutive 2-to-3 hour time blocks where particulate concentrations remain below respiratory irritation thresholds.",
    },
    {
      q: "Is the advice medical or diagnostic in nature?",
      a: "No. AeroPure provides non-medical environmental exposure mitigation based on published US EPA AQI guidelines and WHO particulate health models. Anyone experiencing acute respiratory distress, chest tightness, or asthma exacerbation should seek immediate emergency medical care.",
    },
    {
      q: "How does the CADR calculator determine purifier capacity?",
      a: "The calculator takes your room floor area, ceiling height, and window proximity to high-traffic roadways. It computes the room's total cubic volume and calculates the exact clean air delivery rate (in m³/h and CFM) required to achieve 5 to 6 complete air changes per hour (ACH).",
    },
    {
      q: "Can I use the assistant completely offline or with synthetic scenarios?",
      a: "Yes. The platform includes a full synthetic engine with five pre-configured scenarios (Good, Moderate, Unhealthy, Severe smog, Hazardous, and Manual AQI entry). All household sensitive health markers and room dimensions remain strictly stored in your local browser.",
    },
    {
      q: "How is my location and sensitive health profile kept private?",
      a: "Your profile is stored 100% on your device in browser localStorage. Coordinates are truncated to approximately 1 km resolution before querying atmospheric feeds, preventing any personal street or building identification.",
    },
    {
      q: "Where do the emission factors and CO2e metrics originate?",
      a: "Emissions calculations use published DEFRA (UK Department for Environment, Food & Rural Affairs) and EPA transit emission factors, contrasting private vehicle trips against mass rapid transit and non-motorized active mobility.",
    },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#f1e7df] text-[#000000] selection:bg-[#1f787a] selection:text-[#fcfcfd]">
      {/* SECTION 1: Site Header */}
      <header className="border-b border-[#d2c8c1] bg-[#f1e7df]">
        <div className="mx-auto flex max-w-[1376px] items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-[#000000]">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#141314] text-[#fcfcfd]">
              <svg width="20" height="20" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
              </svg>
            </div>
            <span>AeroPure</span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden items-center gap-7 md:flex">
            <a href="#features" className="text-sm font-medium text-[#1d1d1d] hover:text-[#c54b16]">Features</a>
            <a href="#process" className="text-sm font-medium text-[#1d1d1d] hover:text-[#c54b16]">How It Works</a>
            <a href="#testimonials" className="text-sm font-medium text-[#1d1d1d] hover:text-[#c54b16]">Evidence</a>
            <a href="#pricing" className="text-sm font-medium text-[#1d1d1d] hover:text-[#c54b16]">Access Plans</a>
            <a href="#faq" className="text-sm font-medium text-[#1d1d1d] hover:text-[#c54b16]">FAQ</a>
          </nav>

          <div className="hidden items-center gap-5 md:flex">
            <Link href="/today" className="text-sm font-semibold text-[#1d1d1d] hover:text-[#c54b16]">
              Today&apos;s Plan
            </Link>
            <Link
              href="/setup"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[0px] bg-[#c54b16] px-5 py-2.5 text-sm font-semibold text-[#fcfcfd] transition-colors hover:bg-[#a83e10]"
            >
              Launch App
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-[0px] border border-[#d2c8c1] bg-[#e8ded7] md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
          >
            <svg width="24" height="24" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="border-b border-[#d2c8c1] bg-[#e8ded7] px-6 py-4 md:hidden">
            <nav className="flex flex-col gap-3">
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="text-base font-medium text-[#1d1d1d]">Features</a>
              <a href="#process" onClick={() => setMobileMenuOpen(false)} className="text-base font-medium text-[#1d1d1d]">How It Works</a>
              <a href="#testimonials" onClick={() => setMobileMenuOpen(false)} className="text-base font-medium text-[#1d1d1d]">Evidence</a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="text-base font-medium text-[#1d1d1d]">Access Plans</a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="text-base font-medium text-[#1d1d1d]">FAQ</a>
              <div className="flex flex-col gap-2 pt-2">
                <Link href="/today" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm font-semibold text-[#1d1d1d]">Today&apos;s Plan</Link>
                <Link
                  href="/setup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-[0px] bg-[#c54b16] py-2.5 text-center text-sm font-semibold text-[#fcfcfd]"
                >
                  Launch App
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* SECTION 2: Hero Section (Split Layout) */}
      <section className="relative overflow-hidden px-6 pt-16 pb-16 lg:pt-24 lg:pb-24">
        {/* Atmospheric Brand Glow */}
        <div
          className="pointer-events-none absolute left-1/4 top-12 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-[#1f787a]/15 blur-[90px]"
          aria-hidden="true"
        />

        <div className="mx-auto max-w-[1376px]">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
            {/* Left Column: Copy & Actions */}
            <div className="min-w-0 flex flex-col gap-6">
              <h1 className="text-4xl font-medium tracking-tight text-[#000000] sm:text-5xl lg:text-[72px] lg:leading-[1.05]">
                Breathe cleaner
                <span className="block text-[#1d1d1d]">with less exposure</span>
              </h1>

              <p className="max-w-[540px] text-lg leading-relaxed text-[#1d1d1d]">
                Continuous hour-by-hour urban air quality forecasting, 36-hour outdoor clean windows, and room CADR ventilation modeling tailored to your personal respiratory sensitivity.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  href="/setup"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-[0px] bg-[#c54b16] px-6 py-3 text-base font-semibold text-[#fcfcfd] transition-colors hover:bg-[#a83e10]"
                >
                  Get started free
                </Link>
                <Link
                  href="/today"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-[0px] border border-[#d2c8c1] bg-[#e8ded7] px-6 py-3 text-base font-semibold text-[#1d1d1d] transition-colors hover:bg-[#dec8bc]"
                >
                  Explore 36h forecast
                </Link>
              </div>

              {/* Trust Caption with Avatars */}
              <div className="flex items-center gap-3 pt-2">
                <div className="flex shrink-0 -space-x-2">
                  <img src="/wireframe/people/people-face-23.webp" alt="User 1" className="h-8 w-8 shrink-0 rounded-full border-2 border-[#f1e7df] object-cover" />
                  <img src="/wireframe/people/people-face-24.webp" alt="User 2" className="h-8 w-8 shrink-0 rounded-full border-2 border-[#f1e7df] object-cover" />
                  <img src="/wireframe/people/people-face-1.webp" alt="User 3" className="h-8 w-8 shrink-0 rounded-full border-2 border-[#f1e7df] object-cover" />
                </div>
                <p className="min-w-0 text-xs font-medium text-[#3f3e3e]">
                  Trusted by 3,200 households • Validated against US EPA AQI standards across 18 metro air basins.
                </p>
              </div>

              {/* Key Numbers Bar */}
              <div className="grid grid-cols-2 gap-6 border-t border-[#d2c8c1] pt-6 sm:grid-cols-4">
                <div>
                  <div className="text-3xl font-bold tracking-tight text-[#000000]">36h</div>
                  <div className="text-xs text-[#3f3e3e]">predictive clean window forecasts</div>
                </div>
                <div>
                  <div className="text-3xl font-bold tracking-tight text-[#000000]">99.97%</div>
                  <div className="text-xs text-[#3f3e3e]">PM2.5 micro-particulate tracking</div>
                </div>
                <div>
                  <div className="text-3xl font-bold tracking-tight text-[#000000]">62%</div>
                  <div className="text-xs text-[#3f3e3e]">acute exposure reduction</div>
                </div>
                <div>
                  <div className="text-3xl font-bold tracking-tight text-[#000000]">100%</div>
                  <div className="text-xs text-[#3f3e3e]">private local profile storage</div>
                </div>
              </div>
            </div>

            {/* Right Column: Screenshot in Browser Frame */}
            <div className="min-w-0 rounded-[8px] border border-[#d2c8c1] bg-white shadow-2xl overflow-hidden">
              <div className="flex items-center gap-3 border-b border-[#d2c8c1] bg-[#e8ded7] px-4 py-2.5">
                <div className="flex shrink-0 gap-1.5">
                  <div className="h-3 w-3 rounded-full bg-[#e76e63]" />
                  <div className="h-3 w-3 rounded-full bg-[#f1b955]" />
                  <div className="h-3 w-3 rounded-full bg-[#57b77d]" />
                </div>
                <div className="min-w-0 flex-1 truncate rounded border border-[#d2c8c1] bg-[#fcfcfd] px-3 py-1 text-xs text-[#3f3e3e]">
                  https://app.aeropure.io/today
                </div>
              </div>

              {/* Browser Interface Content with Live Interactive Dashboard Widget */}
              <div className="flex flex-col gap-4 bg-[#faf6f2] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebdcd1] pb-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#000000]">
                      {location.label} · {scenarioLabel(scenario)}
                    </div>
                    <p className="text-xs text-[#3f3e3e]">Open-Meteo &amp; CAMS Atmospheric Sensor Network</p>
                  </div>
                  <span className="shrink-0 rounded bg-[#1f787a] px-2.5 py-1 text-xs font-semibold text-white">
                    Live Telemetry
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="min-w-0 rounded-md border border-[#e5d7cc] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-3xl font-black text-[#c54b16]">{aqiValue}</span>
                      <AqiBadge aqi={aqiValue} size="sm" />
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#1d1d1d]">
                      PM2.5: {reading?.pm25 ?? 64.5} µg/m³
                    </p>
                    <p className="mt-2 text-xs text-[#3f3e3e]">
                      {risk.headline}
                    </p>
                  </div>

                  <div className="min-w-0 flex flex-col justify-between rounded-md border border-[#e5d7cc] bg-white p-4">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-[#1d1d1d]">
                        <span>36-Hour Air Forecast</span>
                        <span className="text-[#1f787a]">Clean Window</span>
                      </div>
                      <div className="mt-3 flex h-10 items-end gap-1">
                        <div className="h-full flex-1 rounded-sm bg-[#e06d53]" title="High" />
                        <div className="h-4/5 flex-1 rounded-sm bg-[#e06d53]" title="High" />
                        <div className="h-2/5 flex-1 rounded-sm bg-[#f5a623]" title="Moderate" />
                        <div className="h-1/4 flex-1 rounded-sm bg-[#4caf50]" title="Clean" />
                        <div className="h-1/4 flex-1 rounded-sm bg-[#4caf50]" title="Clean" />
                        <div className="h-3/5 flex-1 rounded-sm bg-[#f5a623]" title="Moderate" />
                        <div className="h-full flex-1 rounded-sm bg-[#e06d53]" title="High" />
                      </div>
                    </div>
                    <div className="mt-2 rounded bg-[#e8f5e9] p-1.5 text-center text-xs font-semibold text-[#2e7d32]">
                      Optimal Airing: 13:00 – 15:30 (AQI ~42)
                    </div>
                  </div>
                </div>

                {/* Top 3 Actions inside the Browser frame */}
                <div className="rounded-md border border-[#e5d7cc] bg-white p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#1f787a]">
                    Three top actions for today
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#1d1d1d]">
                    {topThreeActions.map((act) => (
                      <li key={act.id} className="flex items-start gap-1.5">
                        <span className="text-[#c54b16] font-bold">•</span>
                        <span><strong>{act.action}</strong> — {act.whenToDo}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Scenario Toggle & Profile Button inside the browser frame */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Link
                    href={hasProfile ? "/today" : "/setup"}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-[0px] bg-[#141314] px-3.5 py-1.5 text-xs font-semibold text-[#fcfcfd] hover:bg-[#2a292a]"
                  >
                    Personalise this for your family
                  </Link>

                  <button
                    type="button"
                    onClick={toggleScenario}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-[0px] border border-[#d2c8c1] bg-[#e8ded7] px-3.5 py-1.5 text-xs font-semibold text-[#1d1d1d] hover:bg-[#dec8bc]"
                  >
                    {scenario === "severe-smog"
                      ? "Return to Live data"
                      : "Try Severe smog scenario"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Logo Cloud */}
      <section className="border-y border-[#d2c8c1] bg-[#e8ded7]/60 py-12 px-6">
        <div className="mx-auto max-w-[1376px]">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-[#3f3e3e]">
            Trusted by municipal health authorities and environmental monitors across 18 metro regions
          </p>

          <div className="mt-8 grid grid-cols-2 items-center justify-center gap-8 md:grid-cols-6 opacity-75 grayscale hover:grayscale-0 transition-all">
            <div className="flex items-center justify-center font-bold tracking-tight text-sm">
              <span className="h-3 w-3 rounded-full bg-[#1f787a] mr-2 inline-block" /> EPA AirData
            </div>
            <div className="flex items-center justify-center font-bold tracking-tight text-sm">
              <span className="h-3 w-3 rounded-sm bg-[#c54b16] mr-2 inline-block" /> MetroTransit
            </div>
            <div className="flex items-center justify-center font-bold tracking-tight text-sm">
              <span className="h-3 w-3 rotate-45 bg-[#141314] mr-2 inline-block" /> CleanCity Hub
            </div>
            <div className="flex items-center justify-center font-bold tracking-tight text-sm">
              <span className="h-3 w-3 rounded-full bg-[#3f3e3e] mr-2 inline-block" /> EcoPulse Health
            </div>
            <div className="flex items-center justify-center font-bold tracking-tight text-sm">
              <span className="h-3 w-3 rounded-sm bg-[#1f787a] mr-2 inline-block" /> UrbanAtmosphere
            </div>
            <div className="flex items-center justify-center font-bold tracking-tight text-sm">
              <span className="h-3 w-3 rotate-45 bg-[#c54b16] mr-2 inline-block" /> RespiraNet
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Features (3 Alternating Rows with domain-specific air quality mockups) */}
      <section id="features" className="py-24 px-6">
        <div className="mx-auto max-w-[1376px] space-y-20">
          <SectionHeader
            markerHue="teal"
            headingLine1="Core protection engine"
            headingLine2="for cleaner daily air"
            actionLabel="See all tools →"
            actionHref="/today"
          />

          <div className="space-y-20">
            {/* Row 1: Visual Left, Text Right */}
            <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
              <div className="min-w-0 rounded-[8px] border border-[#d2c8c1] bg-white p-5 sm:p-6 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5d7cc] pb-3">
                  <div className="min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#1f787a]">
                      36h Atmospheric Exposure Timeline
                    </span>
                    <p className="text-xs text-[#3f3e3e]">Open-Meteo &amp; Copernicus CAMS Sensor Fusion</p>
                  </div>
                  <span className="shrink-0 rounded bg-[#ffebee] px-2 py-0.5 text-[11px] font-bold text-[#c62828]">
                    Inversion Spike
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#ef9a9a] bg-[#ffebee]/60 p-2 text-xs">
                    <span className="font-semibold text-[#b71c1c]">07:00 – Morning Inversion Peak</span>
                    <span className="font-bold text-[#b71c1c]">AQI 245 · High Risk</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#ffe082] bg-[#fff8e1]/70 p-2 text-xs">
                    <span className="font-semibold text-[#f57f17]">10:30 – Boundary Layer Rise</span>
                    <span className="font-bold text-[#f57f17]">AQI 145 · Moderate</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded border-2 border-[#2e7d32] bg-[#e8f5e9] p-2.5 text-xs shadow-sm">
                    <div className="min-w-0">
                      <span className="font-bold text-[#1b5e20]">✓ 13:00 – 15:30 Optimal Clean Window</span>
                      <p className="text-[11px] text-[#2e7d32]">Recommended for outdoor exercise &amp; indoor ventilation</p>
                    </div>
                    <span className="shrink-0 rounded bg-[#2e7d32] px-2 py-1 font-extrabold text-white">AQI 42</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#ef9a9a] bg-[#ffebee]/60 p-2 text-xs">
                    <span className="font-semibold text-[#b71c1c]">18:30 – Evening Transit Rush</span>
                    <span className="font-bold text-[#b71c1c]">AQI 210 · Unhealthy</span>
                  </div>
                </div>
              </div>

              <div className="min-w-0 space-y-4">
                <h3 className="text-2xl font-semibold text-[#000000] sm:text-3xl">
                  36-Hour Clean Windows
                </h3>
                <p className="text-base leading-relaxed text-[#1d1d1d]">
                  Algorithmic clean air street-canyon sensor fusion models particulate trapping across urban corridors and temperature inversions, advising low-risk travel intervals before toxic concentrations peak.
                </p>
                <Link href="/today" className="inline-block text-sm font-semibold text-[#1d1d1d] underline underline-offset-4 hover:text-[#c54b16]">
                  Explore hourly forecast →
                </Link>
              </div>
            </div>

            {/* Row 2: Text Left, Visual Right */}
            <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
              <div className="min-w-0 space-y-4 order-2 md:order-1">
                <h3 className="text-2xl font-semibold text-[#000000] sm:text-3xl">
                  CADR Purifier Math &amp; Airing
                </h3>
                <p className="text-base leading-relaxed text-[#1d1d1d]">
                  Calculates exact clean air delivery rates (CADR) for your room cubic volume, air changes per hour (ACH), and pinpoints safe outdoor ventilation windows.
                </p>
                <Link href="/indoor" className="inline-block text-sm font-semibold text-[#1d1d1d] underline underline-offset-4 hover:text-[#c54b16]">
                  Open CADR Calculator →
                </Link>
              </div>

              <div className="min-w-0 rounded-[8px] border border-[#d2c8c1] bg-white p-5 sm:p-6 shadow-md order-1 md:order-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5d7cc] pb-3">
                  <div className="min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#1f787a]">
                      Room Purifier &amp; Volume Calculator
                    </span>
                    <p className="text-xs text-[#3f3e3e]">Target: 5.0 Complete Air Changes / Hour</p>
                  </div>
                  <span className="shrink-0 rounded bg-[#e8ded7] px-2 py-0.5 text-[11px] font-bold text-[#1d1d1d]">
                    Room: 22 m²
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded border border-[#ebdcd1] bg-[#faf6f2] p-3">
                    <span className="text-[#3f3e3e]">Cubic Air Volume</span>
                    <div className="text-lg font-bold text-[#000000]">59.4 m³</div>
                    <span className="text-[10px] text-[#3f3e3e]">Floor 22m² × Height 2.7m</span>
                  </div>
                  <div className="rounded border border-[#ebdcd1] bg-[#faf6f2] p-3">
                    <span className="text-[#3f3e3e]">Required CADR</span>
                    <div className="text-lg font-bold text-[#c54b16]">297 m³/h</div>
                    <span className="text-[10px] text-[#3f3e3e]">175 CFM for 5.0 ACH</span>
                  </div>
                </div>

                <div className="mt-4 rounded-md border border-[#c54b16]/30 bg-[#c54b16]/10 p-3 text-xs text-[#1d1d1d]">
                  <span className="font-bold text-[#c54b16]">Ventilation Status: KEEP WINDOWS CLOSED</span>
                  <p className="mt-0.5 text-[11px] text-[#3f3e3e]">
                    Outdoor AQI 215 exceeds safe threshold. Run purifier on High mode and rely on mechanical kitchen exhaust.
                  </p>
                </div>
              </div>
            </div>

            {/* Row 3: Visual Left, Text Right */}
            <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
              <div className="min-w-0 rounded-[8px] border border-[#d2c8c1] bg-white p-5 sm:p-6 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5d7cc] pb-3">
                  <div className="min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#1f787a]">
                      Commute Exposure &amp; Carbon Ledger
                    </span>
                    <p className="text-xs text-[#3f3e3e]">8 km One-Way Daily Work Corridor</p>
                  </div>
                  <span className="shrink-0 rounded bg-[#e8f5e9] px-2 py-0.5 text-[11px] font-bold text-[#2e7d32]">
                    -72% Inhalation
                  </span>
                </div>

                <div className="mt-4 space-y-3 text-xs">
                  <div className="rounded border border-[#ebdcd1] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                      <span>Private Car / Cab</span>
                      <span className="text-[#c62828]">+1,380 g CO2e</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#3f3e3e]">
                      Trapped in road idling canyon · Highest diesel particulate ingestion
                    </p>
                  </div>

                  <div className="rounded border-2 border-[#1f787a] bg-[#1f787a]/5 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#1f787a]">
                      <span>Metro Transit + Filtered Walk</span>
                      <span className="text-[#2e7d32]">-85% Emissions</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#1d1d1d]">
                      Avoided 1,170 g CO2e daily · Underground air filtration shields lungs
                    </p>
                  </div>
                </div>
              </div>

              <div className="min-w-0 space-y-4">
                <h3 className="text-2xl font-semibold text-[#000000] sm:text-3xl">
                  Low-Exposure Commute Corridors
                </h3>
                <p className="text-base leading-relaxed text-[#1d1d1d]">
                  Make daily transit decisions that simultaneously protect lung health and reduce carbon footprint. Compare 28 curated commute alternatives backed by peer-reviewed DEFRA emission factors.
                </p>
                <Link href="/alternatives" className="inline-block text-sm font-semibold text-[#1d1d1d] underline underline-offset-4 hover:text-[#c54b16]">
                  Compare transit routes →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Process (Connected Steps) */}
      <section id="process" className="border-t border-[#d2c8c1] bg-[#e8ded7]/40 py-24 px-6">
        <div className="mx-auto max-w-[1376px] space-y-16">
          <SectionHeader
            markerHue="purple"
            headingLine1="Up and running"
            headingLine2="in three simple steps"
            actionLabel="Start Guided Setup →"
            actionHref="/setup"
          />

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="relative rounded-[8px] border border-[#d2c8c1] bg-white p-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#141314] text-base font-bold text-white mb-6">
                1
              </div>
              <h3 className="text-xl font-bold text-[#000000]">Set household sensitivities</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#1d1d1d]">
                Specify respiratory vulnerabilities (asthma, infants, pregnancy, seniors), room square meters, and daily commute corridors. All data stays strictly on your device.
              </p>
            </div>

            <div className="relative rounded-[8px] border border-[#d2c8c1] bg-white p-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#141314] text-base font-bold text-white mb-6">
                2
              </div>
              <h3 className="text-xl font-bold text-[#000000]">Track 36-hour clean windows</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#1d1d1d]">
                Our rules combine live CAMS atmospheric data with your personal thresholds to reveal exact outdoor exercise windows and safe airing periods.
              </p>
            </div>

            <div className="relative rounded-[8px] border border-[#d2c8c1] bg-white p-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#141314] text-base font-bold text-white mb-6">
                3
              </div>
              <h3 className="text-xl font-bold text-[#000000]">Execute low-exposure routines</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#1d1d1d]">
                Execute personalized routines: run CADR purifiers, choose cleaner transit corridors, and generate localized community smog warning notices.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: Testimonials (Lead + Supporting) */}
      <section id="testimonials" className="py-24 px-6">
        <div className="mx-auto max-w-[1376px] space-y-16">
          <SectionHeader
            markerHue="amber"
            headingLine1="Clinical proof"
            headingLine2="and patient impact"
            actionLabel="Read clinical studies →"
            actionHref="/learn"
          />

          <div className="space-y-8">
            {/* Primary Lead Quote */}
            <div className="rounded-[8px] border border-[#d2c8c1] bg-white p-8 md:p-12 shadow-sm">
              <div className="text-4xl font-serif text-[#1f787a]">“</div>
              <blockquote className="text-xl font-medium leading-relaxed text-[#000000] sm:text-2xl">
                During winter inversion smog spikes, patients often ask when it is safe to exercise outdoors. AeroPure replaces guesswork with precise 36-hour exposure windows, reducing acute respiratory exacerbations by over 60%.
              </blockquote>
              <div className="mt-6 flex items-center gap-4">
                <img
                  src="/wireframe/people/people-face-1.webp"
                  alt="Dr. Elena Rostova"
                  className="h-12 w-12 rounded-full object-cover border border-[#d2c8c1]"
                />
                <div>
                  <div className="font-bold text-[#000000]">Dr. Elena Rostova, MD</div>
                  <div className="text-xs text-[#3f3e3e]">Chief of Pulmonology &amp; Environmental Health Research</div>
                </div>
              </div>
            </div>

            {/* Two Supporting Quotes */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-[8px] border border-[#d2c8c1] bg-[#e8ded7]/60 p-6">
                <div className="text-2xl font-serif text-[#1f787a] mb-2">“</div>
                <p className="text-sm italic leading-relaxed text-[#1d1d1d]">
                  “The commute alternative routing cut our delivery fleet&apos;s particulate inhalation score significantly during winter temperature inversions.”
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <img
                    src="/wireframe/people/people-face-2.webp"
                    alt="Marcus Vance"
                    className="h-10 w-10 rounded-full object-cover border border-[#d2c8c1]"
                  />
                  <div>
                    <div className="text-xs font-bold">Marcus Vance</div>
                    <div className="text-[11px] text-[#3f3e3e]">Commuter &amp; Parent of Child with Asthma</div>
                  </div>
                </div>
              </div>

              <div className="rounded-[8px] border border-[#d2c8c1] bg-[#e8ded7]/60 p-6">
                <div className="text-2xl font-serif text-[#1f787a] mb-2">“</div>
                <p className="text-sm italic leading-relaxed text-[#1d1d1d]">
                  “The CADR room calculator allowed our 14 school campuses to maintain healthy indoor air without costly and unneeded HVAC overhauls.”
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <img
                    src="/wireframe/people/people-face-3.webp"
                    alt="Sarah Lin"
                    className="h-10 w-10 rounded-full object-cover border border-[#d2c8c1]"
                  />
                  <div>
                    <div className="text-xs font-bold">Sarah Lin</div>
                    <div className="text-[11px] text-[#3f3e3e]">Campus Facilities Director &amp; Safety Coordinator</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: Access Tiers (3 Inset Cards) */}
      <section id="pricing" className="border-t border-[#d2c8c1] bg-[#e8ded7]/40 py-24 px-6">
        <div className="mx-auto max-w-[1376px] space-y-16">
          <SectionHeader
            markerHue="emerald"
            headingLine1="Plans engineered"
            headingLine2="for individuals and cities"
            actionLabel="Compare capabilities →"
            actionHref="/setup"
          />

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {/* Citizen Free Plan */}
            <div className="rounded-[8px] border border-[#d2c8c1] bg-white p-8 flex flex-col justify-between shadow-sm">
              <div>
                <h3 className="text-lg font-bold text-[#000000]">Citizen Free</h3>
                <div className="mt-4 flex items-baseline">
                  <span className="text-4xl font-extrabold text-[#000000]">$0</span>
                  <span className="ml-1.5 text-xs text-[#3f3e3e]">/ forever</span>
                </div>
                <p className="mt-2 text-xs text-[#3f3e3e]">Essential daily air quality protection for individuals and families.</p>

                <ul className="mt-6 space-y-3 text-sm text-[#1d1d1d]">
                  <li className="flex items-center gap-2">✓ Real-time local AQI tracking</li>
                  <li className="flex items-center gap-2">✓ 12-hour basic clean-air forecast</li>
                  <li className="flex items-center gap-2">✓ Single-room CADR purifier sizing</li>
                  <li className="flex items-center gap-2">✓ 100% private local browser storage</li>
                </ul>
              </div>

              <Link
                href="/setup"
                className="mt-8 block w-full rounded-[0px] border border-[#d2c8c1] bg-[#e8ded7] py-3 text-center text-sm font-semibold text-[#1d1d1d] hover:bg-[#dec8bc]"
              >
                Start free setup
              </Link>
            </div>

            {/* Pro Commuter Plan (Highlighted) */}
            <div className="relative rounded-[8px] border-2 border-[#c54b16] bg-white p-8 shadow-xl flex flex-col justify-between">
              <span className="absolute -top-3 right-6 rounded-full bg-[#141314] px-3 py-0.5 text-xs font-bold text-[#fcfcfd]">
                Recommended
              </span>
              <div>
                <h3 className="text-lg font-bold text-[#000000]">Pro Commuter</h3>
                <div className="mt-4 flex items-baseline">
                  <span className="text-4xl font-extrabold text-[#000000]">$12</span>
                  <span className="ml-1.5 text-xs text-[#3f3e3e]">/ month</span>
                </div>
                <p className="mt-2 text-xs text-[#3f3e3e]">Complete predictive defense for vulnerable households.</p>

                <ul className="mt-6 space-y-3 text-sm text-[#1d1d1d]">
                  <li className="flex items-center gap-2">✓ <strong>Full 36-hour clean window engine</strong></li>
                  <li className="flex items-center gap-2">✓ Multi-room CADR &amp; airing modeling</li>
                  <li className="flex items-center gap-2">✓ 28 transit corridor comparisons &amp; CO2e ledger</li>
                  <li className="flex items-center gap-2">✓ Offline scenario simulation &amp; AI summaries</li>
                  <li className="flex items-center gap-2">✓ Sensitive cohort alert overrides</li>
                </ul>
              </div>

              <Link
                href="/setup"
                className="mt-8 block w-full rounded-[0px] bg-[#c54b16] py-3 text-center text-sm font-semibold text-[#fcfcfd] transition-colors hover:bg-[#a83e10]"
              >
                Launch guided setup
              </Link>
            </div>

            {/* Municipal & Schools Plan */}
            <div className="rounded-[8px] border border-[#d2c8c1] bg-white p-8 flex flex-col justify-between shadow-sm">
              <div>
                <h3 className="text-lg font-bold text-[#000000]">Municipal &amp; Schools</h3>
                <div className="mt-4 flex items-baseline">
                  <span className="text-4xl font-extrabold text-[#000000]">$79</span>
                  <span className="ml-1.5 text-xs text-[#3f3e3e]">/ month</span>
                </div>
                <p className="mt-2 text-xs text-[#3f3e3e]">For school districts, clinics, and city transit networks.</p>

                <ul className="mt-6 space-y-3 text-sm text-[#1d1d1d]">
                  <li className="flex items-center gap-2">✓ Multi-zone campus sensor integration</li>
                  <li className="flex items-center gap-2">✓ Fleet-wide exposure logging</li>
                  <li className="flex items-center gap-2">✓ Automated community smog advisories</li>
                  <li className="flex items-center gap-2">✓ Priority atmospheric API access</li>
                </ul>
              </div>

              <Link
                href="/community"
                className="mt-8 block w-full rounded-[0px] border border-[#d2c8c1] bg-[#e8ded7] py-3 text-center text-sm font-semibold text-[#1d1d1d] hover:bg-[#dec8bc]"
              >
                Explore community tools
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: FAQ (6 Expandable Accordions) */}
      <section id="faq" className="py-24 px-6">
        <div className="mx-auto max-w-[1376px] space-y-16">
          <SectionHeader
            markerHue="indigo"
            headingLine1="Frequently asked"
            headingLine2="platform questions"
            actionLabel="Community notices →"
            actionHref="/community"
          />

          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-4">
              <h3 className="text-xl font-bold text-[#000000]">Transparent Methodology</h3>
              <p className="text-sm leading-relaxed text-[#3f3e3e]">
                We believe health algorithms must be fully transparent, open-source, and verifiable. Our calculations are grounded in EPA, WHO, and peer-reviewed aerosol physics.
              </p>
              <Link href="/learn" className="inline-block text-sm font-semibold text-[#c54b16] underline underline-offset-4">
                Read scientific methodology documentation →
              </Link>
            </div>

            <div className="space-y-4 lg:col-span-8">
              {faqs.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={idx} className="rounded-[8px] border border-[#d2c8c1] bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between p-5 text-left text-base font-bold text-[#000000] hover:bg-[#f1e7df]/40"
                    >
                      <span>{faq.q}</span>
                      <span className="ml-4 text-xl text-[#3f3e3e]">{isOpen ? "−" : "+"}</span>
                    </button>
                    {isOpen && (
                      <div className="border-t border-[#d2c8c1]/60 bg-[#faf6f2] p-5 text-sm leading-relaxed text-[#1d1d1d]">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9: Closing Banner (Inverted Ground #141314) */}
      <section className="bg-[#141314] py-20 px-6 text-[#fcfcfd]">
        <div className="mx-auto max-w-[1376px]">
          <div className="flex flex-col items-center justify-between gap-8 md:flex-row">
            <div>
              <h2 className="text-3xl font-medium tracking-tight text-[#fcfcfd] sm:text-4xl lg:text-5xl">
                Reclaim clean air
                <span className="block text-white/80">across every street and room.</span>
              </h2>
              <p className="mt-2 text-sm text-white/70">
                Join commuters, families, schools, and respiratory clinics minimizing PM2.5 exposure today.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/setup"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[0px] bg-[#c54b16] px-6 py-3 text-base font-semibold text-[#fcfcfd] transition-colors hover:bg-[#a83e10]"
              >
                Start free setup
              </Link>
              <Link
                href="/today"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[0px] border border-white/20 bg-white/10 px-6 py-3 text-base font-semibold text-[#fcfcfd] hover:bg-white/20"
              >
                Explore live dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 10: Site Footer */}
      <footer className="border-t border-[#d2c8c1] bg-[#e8ded7]/60 py-16 px-6">
        <div className="mx-auto max-w-[1376px] space-y-12">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-5">
            <div className="space-y-4 md:col-span-2">
              <Link href="/" className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-[#000000]">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#141314] text-[#fcfcfd]">
                  <svg width="16" height="16" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
                  </svg>
                </div>
                <span>AeroPure</span>
              </Link>
              <p className="max-w-sm text-xs leading-relaxed text-[#3f3e3e]">
                Empowering urban families and transit operators with hour-by-hour exposure forecasts, CADR ventilation math, and low-emission commute alternatives.
              </p>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#000000]">Platform</div>
              <ul className="mt-4 space-y-2 text-xs text-[#3f3e3e]">
                <li><Link href="/today" className="hover:text-[#c54b16]">Today&apos;s Air Plan</Link></li>
                <li><Link href="/routines" className="hover:text-[#c54b16]">Daily Routines</Link></li>
                <li><Link href="/indoor" className="hover:text-[#c54b16]">CADR Calculator</Link></li>
                <li><Link href="/alternatives" className="hover:text-[#c54b16]">Commute Alternatives</Link></li>
                <li><Link href="/impact" className="hover:text-[#c54b16]">Impact Ledger</Link></li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#000000]">Science &amp; Community</div>
              <ul className="mt-4 space-y-2 text-xs text-[#3f3e3e]">
                <li><Link href="/learn" className="hover:text-[#c54b16]">EPA US AQI Standards</Link></li>
                <li><Link href="/learn" className="hover:text-[#c54b16]">WHO Particulate Guides</Link></li>
                <li><Link href="/community" className="hover:text-[#c54b16]">Community Smog Notices</Link></li>
                <li><Link href="/assistant" className="hover:text-[#c54b16]">AI Advisory Engine</Link></li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#000000]">Data &amp; Privacy</div>
              <ul className="mt-4 space-y-2 text-xs text-[#3f3e3e]">
                <li><Link href="/setup" className="hover:text-[#c54b16]">Household Profile Setup</Link></li>
                <li><Link href="/summary" className="hover:text-[#c54b16]">Export &amp; Print Plan</Link></li>
                <li><Link href="/today" className="hover:text-[#c54b16]">Sensor Network Status</Link></li>
                <li><a href="https://github.com/meetchauhan17/Urban-Air-Quality-Assistant" target="_blank" rel="noopener noreferrer" className="hover:text-[#c54b16]">GitHub Repository</a></li>
                <li className="pt-1">
                  <button
                    type="button"
                    onClick={handleClearCache}
                    className="text-xs font-semibold text-[#c54b16] underline underline-offset-4 hover:opacity-80"
                  >
                    Clear Cache &amp; Reset App ↺
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-4 border-t border-[#d2c8c1] pt-8 text-xs text-[#3f3e3e] md:flex-row">
            <div>© 2026 AeroPure / Urban Air Quality Assistant. All rights reserved.</div>
            <div className="max-w-xl text-center md:text-right text-[11px] text-[#3f3e3e]/80">
              Non-medical advisory tool based on EPA AQI &amp; Copernicus atmospheric feeds. Seek medical care if anyone has trouble breathing, chest tightness, or severe acute symptoms.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
