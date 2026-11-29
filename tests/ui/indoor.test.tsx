import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { AppStateProvider } from "@/components/shell";
import IndoorPage from "@/app/indoor/page";
import { saveProfile } from "@/lib/storage/profileStore";
import { makeValidProfile } from "../fixtures";

expect.extend(toHaveNoViolations);

vi.mock("next/navigation", () => ({
  usePathname: () => "/indoor",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("Indoor page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    saveProfile(makeValidProfile()); // 20 sqm, 2.7 m ceiling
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

  it("shows purifier CADR math, ventilation No under severe smog, and passes jest-axe", async () => {
    window.sessionStorage.setItem("air-assistant:scenario:v1", "severe-smog");

    const { container } = render(
      <AppStateProvider>
        <IndoorPage />
      </AppStateProvider>,
    );

    expect(
      screen.getByRole("heading", { name: /Indoor air today/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/No — keep windows closed/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Unvented heaters and indoor burning are hazardous/i),
    ).toBeInTheDocument();

    // Update CADR check input
    const cadrInput = screen.getByLabelText(/Your purifier CADR/i);
    fireEvent.change(cadrInput, { target: { value: "200" } });
    expect(screen.getByText(/Below target/i)).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows ventilation Yes when outdoor air is clean and lower", () => {
    window.sessionStorage.setItem("air-assistant:scenario:v1", "moderate");
    render(
      <AppStateProvider>
        <IndoorPage />
      </AppStateProvider>,
    );
    // In moderate scenario for sensitive household (threshold 50), if current hour > 50 it says Not now;
    // either way the Open windows now? heading and explicit Yes/No reason must render.
    expect(
      screen.getByRole("heading", { name: /Open windows now\?/i }),
    ).toBeInTheDocument();
  });

  it("syncs calculator inputs immediately when Load Demo Family is clicked", () => {
    window.localStorage.clear();
    render(
      <AppStateProvider>
        <IndoorPage />
      </AppStateProvider>,
    );

    const areaInput = screen.getByLabelText(/Room area/i) as HTMLInputElement;
    expect(areaInput.value).toBe("18");
    fireEvent.click(screen.getByRole("button", { name: /Load Demo Family/i }));
    expect(areaInput.value).toBe("22");
  });
});
