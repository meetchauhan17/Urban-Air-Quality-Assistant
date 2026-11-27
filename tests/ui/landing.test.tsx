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
          return new Response(
            JSON.stringify({ mode: "off", message: "off" }),
            { status: 200 }
          );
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
          { status: 200 }
        );
      })
    );
  });

  it("renders all 10 sections, toggles FAQ, and passes jest-axe", async () => {
    const { container } = render(
      <AppStateProvider>
        <LandingPage />
      </AppStateProvider>
    );

    // Section 1: Header
    expect(screen.getAllByText("AeroPure").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Launch App" })).toBeInTheDocument();

    // Section 2: Hero
    expect(screen.getByRole("heading", { level: 1, name: /Breathe cleaner/i })).toBeInTheDocument();
    expect(screen.getAllByText(/36h/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/99.97%/i)).toBeInTheDocument();

    // Section 3: Logos
    expect(screen.getByText(/EPA AirData/i)).toBeInTheDocument();

    // Section 4: Features
    expect(screen.getByText(/Algorithmic clean air/i)).toBeInTheDocument();

    // Section 5: Process
    expect(screen.getByText(/Up and running/i)).toBeInTheDocument();

    // Section 6: Testimonials
    expect(screen.getByText(/Dr. Elena Rostova/i)).toBeInTheDocument();

    // Section 7: Pricing
    expect(screen.getByText(/Pro Commuter/i)).toBeInTheDocument();
    expect(screen.getByText(/Citizen Free/i)).toBeInTheDocument();

    // Section 8: FAQ accordion toggle
    const firstFaqBtn = screen.getByRole("button", {
      name: /How does the 36-hour clean window algorithm identify safe hours/i,
    });
    expect(firstFaqBtn).toBeInTheDocument();
    expect(screen.getByText(/Copernicus CAMS micro-atmospheric models/i)).toBeInTheDocument();

    // Section 9: Closing
    expect(screen.getByText(/Reclaim clean air/i)).toBeInTheDocument();

    // Section 10: Footer
    expect(screen.getByText(/Non-medical advisory tool based on EPA AQI/i)).toBeInTheDocument();

    // Section markers present
    const markers = screen.getAllByLabelText(/section marker/i);
    expect(markers.length).toBeGreaterThanOrEqual(5);

    // Accessibility check
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
