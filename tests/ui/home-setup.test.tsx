import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { AppStateProvider } from "@/components/shell";
import HomePage from "@/app/page";
import SetupPage from "@/app/setup/page";
import { readProfile } from "@/lib/storage/profileStore";

expect.extend(toHaveNoViolations);

const pushMock = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("Home and Setup pages", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    pushMock.mockReset();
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
              aqi: 88,
              category: "moderate",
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

  it("renders Home with AQI badge, scenario toggle, and passes jest-axe", async () => {
    const { container } = render(
      <AppStateProvider>
        <HomePage />
      </AppStateProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText(/AQI 88/i).length).toBeGreaterThan(0);
    });
    expect(
      screen.getByText(/Personalise this for your family/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Three top actions for today/i),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Try Severe smog scenario/i }),
    );
    expect(
      screen.getByRole("button", { name: /Return to Live data/i }),
    ).toBeInTheDocument();

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it("validates invalid input on Setup, moves focus, and completes wizard to save profile", async () => {
    const { container } = render(
      <AppStateProvider>
        <SetupPage />
      </AppStateProvider>,
    );

    // Step 1: clear location label to trigger validation error & focus
    const locInput = screen.getByLabelText(/Selected city or area/i);
    fireEvent.change(locInput, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Next step/i }));

    const alerts = await screen.findAllByRole("alert");
    expect(alerts.length).toBeGreaterThan(0);
    expect(document.activeElement).toBe(locInput);

    // Fix Step 1 by clicking sample city Gurugram
    fireEvent.click(screen.getByRole("button", { name: /Gurugram/i }));
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: /Next step/i }));

    // Step 2: Household
    expect(
      screen.getByText(/Step 2 of 4: Household members/i),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: /Next step/i }));

    // Step 3: Home
    expect(screen.getByText(/Step 3 of 4: Your home/i)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: /Next step/i }));

    // Step 4: Lifestyle -> Review
    expect(
      screen.getByText(/Step 4 of 4: Daily lifestyle/i),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: /Review profile/i }));

    // Review -> Save
    expect(
      screen.getByText(/Review your profile before saving/i),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Save profile & view Today/i }),
    );

    const stored = readProfile();
    expect(stored.ok).toBe(true);
    if (stored.ok) {
      expect(stored.data?.location.label).toContain("Gurugram");
    }
    expect(pushMock).toHaveBeenCalledWith("/today");
  });
});
