import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { AppStateProvider } from "@/components/shell";
import LandingPage from "@/app/landing/page";

expect.extend(toHaveNoViolations);

vi.mock("next/navigation", () => ({
  usePathname: () => "/landing",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("LandingPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/ai-status")) {
          return new Response(JSON.stringify({ mode: "off", message: "off" }), {
            status: 200,
          });
        }
        return new Response(
          JSON.stringify({
            reading: {
              aqi: 168,
              category: "unhealthy",
              pm25: 88.4,
              time: "2026-11-27T12:00",
              source: "live",
            },
            forecast: [],
          }),
          { status: 200 },
        );
      }),
    );
  });

  it("renders unified AeroPure home sections, toggles scenario, omits unnecessary SaaS clutter, and passes jest-axe", async () => {
    const { container } = render(
      <AppStateProvider>
        <LandingPage />
      </AppStateProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText(/AQI 168/i).length).toBeGreaterThan(0);
    });

    // Hero & Core Sections
    expect(
      screen.getByRole("heading", { level: 1, name: /Breathe cleaner/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Next-best outdoor window/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Three top actions for today/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Built for daily air decisions/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/How it works/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/General guidance, not medical advice/i).length,
    ).toBeGreaterThan(0);

    // Scenario toggle works cleanly
    fireEvent.click(
      screen.getByRole("button", { name: /Try Severe smog scenario/i }),
    );
    expect(
      screen.getByRole("button", { name: /Return to Live data/i }),
    ).toBeInTheDocument();

    // Unnecessary SaaS filler removed
    expect(screen.queryByText(/Pro Commuter/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/EPA AirData/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Dr\. Elena Rostova/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/section marker/i)).not.toBeInTheDocument();

    // Accessibility check
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
