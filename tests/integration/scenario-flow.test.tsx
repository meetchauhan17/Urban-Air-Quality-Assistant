import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { AppStateProvider } from "@/components/shell";
import TodayPage from "@/app/today/page";
import RoutinesPage from "@/app/routines/page";
import IndoorPage from "@/app/indoor/page";
import ImpactPage from "@/app/impact/page";
import { saveProfile } from "@/lib/storage/profileStore";
import { makeValidProfile } from "../fixtures";

vi.mock("next/navigation", () => ({
  usePathname: () => "/today",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("Integration: Severe smog vs Good scenario across Today, Routines, Indoor, Impact", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    saveProfile(makeValidProfile()); // Delhi family with child+asthma, 20 sqm room, 12km car commute
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ mode: "off", message: "off" }), {
            status: 200,
          }),
      ),
    );
  });

  it("shows distinct guidance between Good (manual AQI 35) and Severe smog across Today, Routines, Indoor, and Impact", () => {
    // 1. GOOD scenario (Manual AQI 35)
    window.sessionStorage.setItem("air-assistant:scenario:v1", "manual");
    window.sessionStorage.setItem("air-assistant:manual-aqi:v1", "35");

    render(
      <AppStateProvider>
        <TodayPage />
      </AppStateProvider>,
    );
    const goodTodayHeadline = screen.getByRole("heading", {
      level: 1,
    }).textContent;
    expect(goodTodayHeadline).toContain("good");
    cleanup();

    render(
      <AppStateProvider>
        <RoutinesPage />
      </AppStateProvider>,
    );
    const goodRoutinesText = document.body.textContent ?? "";
    expect(goodRoutinesText).toContain("good air");
    cleanup();

    render(
      <AppStateProvider>
        <IndoorPage />
      </AppStateProvider>,
    );
    expect(screen.getByText(/4 air changes per hour/i)).toBeInTheDocument();
    cleanup();

    // 2. SEVERE SMOG scenario
    window.sessionStorage.setItem("air-assistant:scenario:v1", "severe-smog");

    render(
      <AppStateProvider>
        <TodayPage />
      </AppStateProvider>,
    );
    const severeTodayHeadline = screen.getByRole("heading", {
      level: 1,
    }).textContent;
    expect(severeTodayHeadline).not.toEqual(goodTodayHeadline);
    expect(
      screen.getByText(/Protective steps for unhealthy air/i),
    ).toBeInTheDocument();
    cleanup();

    render(
      <AppStateProvider>
        <RoutinesPage />
      </AppStateProvider>,
    );
    const severeRoutinesText = document.body.textContent ?? "";
    expect(severeRoutinesText).not.toEqual(goodRoutinesText);
    cleanup();

    render(
      <AppStateProvider>
        <IndoorPage />
      </AppStateProvider>,
    );
    expect(screen.getByText(/No — keep windows closed/i)).toBeInTheDocument();
    expect(screen.getByText(/(5|6) air changes per hour/i)).toBeInTheDocument();
    cleanup();

    render(
      <AppStateProvider>
        <ImpactPage />
      </AppStateProvider>,
    );
    expect(
      screen.getByRole("heading", { name: /See what a change would do/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Your combined plan/i)).toBeInTheDocument();
  });
});
