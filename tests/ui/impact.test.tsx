import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { AppStateProvider } from "@/components/shell";
import ImpactPage from "@/app/impact/page";
import { saveProfile } from "@/lib/storage/profileStore";
import { makeValidProfile } from "../fixtures";

expect.extend(toHaveNoViolations);

vi.mock("next/navigation", () => ({
  usePathname: () => "/impact",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams("alt=commute-metro"),
}));

describe("Impact page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    saveProfile(makeValidProfile());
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

  it("preselects from ?alt=, separates emissions and exposure units, shows zero on no-change, and passes jest-axe", async () => {
    const { container } = render(
      <AppStateProvider>
        <ImpactPage />
      </AppStateProvider>,
    );

    expect(
      screen.getByRole("heading", { name: /See what a change would do/i }),
    ).toBeInTheDocument();

    // Unit groups are separated
    expect(
      screen.getByRole("heading", {
        name: /Cuts emissions \(kg CO2e per year\)/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /Cuts your exposure \(percent range\)/i,
      }),
    ).toBeInTheDocument();

    // Preselected ?alt=commute-metro sets commute select to metro
    const commuteSelect = screen.getByLabelText(
      /Commute mode/i,
    ) as HTMLSelectElement;
    expect(commuteSelect.value).toBe("metro");

    // Switch back to car ("no change") -> shows 0
    fireEvent.change(commuteSelect, { target: { value: "car" } });
    expect(
      screen.getByText(
        /No commute change selected, so estimated yearly emissions change is 0/i,
      ),
    ).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });
});
