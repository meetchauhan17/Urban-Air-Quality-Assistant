import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { AppStateProvider } from "@/components/shell";
import RoutinesPage from "@/app/routines/page";
import AlternativesPage from "@/app/alternatives/page";
import { saveProfile } from "@/lib/storage/profileStore";
import { makeValidProfile } from "../fixtures";

expect.extend(toHaveNoViolations);

vi.mock("next/navigation", () => ({
  usePathname: () => "/routines",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("Routines and Alternatives pages", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    saveProfile(makeValidProfile());
    window.sessionStorage.setItem("air-assistant:scenario:v1", "unhealthy");
  });

  it("persists routine checkboxes and switches AI label when AI responds", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/ai-status")) {
          return new Response(
            JSON.stringify({ mode: "server", message: "on" }),
            { status: 200 },
          );
        }
        if (url.includes("/api/advice")) {
          return new Response(
            JSON.stringify({
              summary: "Custom AI routine summary.",
              items: [
                {
                  title: "School mask",
                  action: "Wear N95 on school run",
                  why: "Unhealthy air",
                  impactNote: "Cuts exposure",
                  effort: "low",
                },
              ],
              source: "ai-server",
            }),
            { status: 200 },
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );

    const { container, unmount } = render(
      <AppStateProvider>
        <RoutinesPage />
      </AppStateProvider>,
    );

    expect(
      screen.getByText(/Built from your profile with built-in rules/i),
    ).toBeInTheDocument();

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes.length).toBeGreaterThan(0);
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 of \d+ done today/i)).toBeInTheDocument();

    // Trigger AI generation
    fireEvent.click(
      screen.getByRole("button", { name: /Regenerate with AI/i }),
    );
    await waitFor(() => {
      expect(screen.getByText(/Personalised by AI/i)).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Custom AI routine summary\./i),
    ).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
    unmount();

    // Re-render and verify checkbox persistence from localStorage
    render(
      <AppStateProvider>
        <RoutinesPage />
      </AppStateProvider>,
    );
    expect(screen.getByText(/1 of \d+ done today/i)).toBeInTheDocument();
  });

  it("renders Alternatives with filters, Not for me + Undo, and passes jest-axe", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ mode: "off", message: "off" }), {
            status: 200,
          }),
      ),
    );

    const { container } = render(
      <AppStateProvider>
        <AlternativesPage />
      </AppStateProvider>,
    );

    expect(
      screen.getByRole("heading", {
        name: /Sustainable alternatives for your routine/i,
      }),
    ).toBeInTheDocument();

    const hideButtons = screen.getAllByRole("button", { name: /Not for me/i });
    const initialCount = hideButtons.length;
    expect(initialCount).toBeGreaterThan(0);

    fireEvent.click(hideButtons[0]);
    expect(screen.getAllByRole("button", { name: /Not for me/i }).length).toBe(
      initialCount - 1,
    );

    fireEvent.click(screen.getByRole("button", { name: /Undo last hide/i }));
    expect(screen.getAllByRole("button", { name: /Not for me/i }).length).toBe(
      initialCount,
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
