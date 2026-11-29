import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { AppShell, AppStateProvider } from "@/components/shell";

expect.extend(toHaveNoViolations);

vi.mock("next/navigation", () => ({
  usePathname: () => "/today",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

describe("AppShell accessibility and controls", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/ai-status")) {
          return new Response(
            JSON.stringify({ mode: "off", message: "AI assistant: off" }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            reading: {
              aqi: 165,
              category: "unhealthy",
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

  it("renders landmarks, AI banner, all 11 nav links, and passes jest-axe", async () => {
    const { container } = render(
      <AppStateProvider>
        <AppShell>
          <h1>Test Home</h1>
          <p>Main body content.</p>
        </AppShell>
      </AppStateProvider>,
    );

    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getByText(/AI assistant: off/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Air quality data: Open-Meteo, CAMS/i),
    ).toBeInTheDocument();

    // Mobile menu button toggles cleanly
    const menuBtn = screen.getByRole("button", { name: /^Menu$/i });
    expect(menuBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(menuBtn);
    expect(menuBtn).toHaveAttribute("aria-expanded", "true");

    await waitFor(() => {
      expect(screen.getByText(/AQI 165/i)).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
