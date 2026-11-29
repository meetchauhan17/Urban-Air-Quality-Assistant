import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { AppStateProvider } from "@/components/shell";
import TodayPage from "@/app/today/page";
import { saveProfile } from "@/lib/storage/profileStore";
import { makeValidProfile } from "../fixtures";

expect.extend(toHaveNoViolations);

vi.mock("next/navigation", () => ({
  usePathname: () => "/today",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("Today page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    saveProfile(makeValidProfile()); // includes child with asthma
    window.sessionStorage.setItem("air-assistant:scenario:v1", "severe-smog");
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

  it("renders SVG chart with descriptive aria-label, toggles to accessible table, and passes jest-axe", async () => {
    const { container } = render(
      <AppStateProvider>
        <TodayPage />
      </AppStateProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("img", { name: /36-hour US AQI forecast chart/i }),
      ).toBeInTheDocument();
    });

    // Urgent warning callout under severe smog
    expect(
      screen.getByText(/Protective steps for unhealthy air/i),
    ).toBeInTheDocument();

    // Empty window honest message under severe smog
    expect(
      screen.getAllByText(
        /No clearly better time today; keep outdoor time short\./i,
      ).length,
    ).toBeGreaterThan(0);

    // Toggle to table
    const toggleBtn = screen.getByRole("button", { name: /Show as table/i });
    fireEvent.click(toggleBtn);
    expect(
      screen.getByRole("table", { name: /36-hour US AQI forecast/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Show as chart/i }),
    ).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });
});
