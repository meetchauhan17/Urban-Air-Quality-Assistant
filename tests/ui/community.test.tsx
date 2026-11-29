import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { AppStateProvider } from "@/components/shell";
import CommunityPage from "@/app/community/page";
import { saveProfile } from "@/lib/storage/profileStore";
import { makeValidProfile } from "../fixtures";

expect.extend(toHaveNoViolations);

vi.mock("next/navigation", () => ({
  usePathname: () => "/community",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("Community page", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    saveProfile(makeValidProfile());
  });

  it("generates fallback template notice when AI is off, copies via clipboard, and passes jest-axe", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText: writeTextMock },
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/ai-status")) {
          return new Response(JSON.stringify({ mode: "off", message: "off" }), {
            status: 200,
          });
        }
        if (url.includes("/api/notice")) {
          const parsed = JSON.parse(String(init?.body ?? "{}"));
          expect(Array.isArray(parsed.actions)).toBe(true);
          return new Response(
            JSON.stringify({
              notice:
                "Dear Neighbours,\nPlease stop burning leaves.\n(General guidance only.)",
              source: "fallback",
            }),
            { status: 200 },
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );

    const { container } = render(
      <AppStateProvider>
        <CommunityPage />
      </AppStateProvider>,
    );

    expect(
      screen.getByRole("heading", { name: /Community actions & notices/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Generate notice/i }));

    await waitFor(() => {
      expect(
        screen.getByLabelText(/Ready-to-send notice/i),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText(/Built from built-in notice template/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Copy$/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });

    expect(await axe(container)).toHaveNoViolations();
  });
});
