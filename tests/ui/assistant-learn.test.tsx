import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { AppStateProvider } from "@/components/shell";
import AssistantPage from "@/app/assistant/page";
import LearnPage from "@/app/learn/page";
import { saveProfile } from "@/lib/storage/profileStore";
import { makeValidProfile } from "../fixtures";

expect.extend(toHaveNoViolations);

vi.mock("next/navigation", () => ({
  usePathname: () => "/assistant",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("Assistant and Learn pages", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("enforces composer 800 char limit, renders fallback label, and passes jest-axe on Assistant", async () => {
    saveProfile(makeValidProfile());
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/ai-status")) {
          return new Response(JSON.stringify({ mode: "off", message: "off" }), {
            status: 200,
          });
        }
        if (url.includes("/api/assistant")) {
          return new Response(
            JSON.stringify({
              reply:
                "Stay indoors today and use a fitted mask if stepping out.",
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
        <AssistantPage />
      </AppStateProvider>,
    );

    const textarea = screen.getByLabelText(
      /Ask a question/i,
    ) as HTMLTextAreaElement;
    expect(textarea.maxLength).toBe(800);

    fireEvent.click(
      screen.getByRole("button", { name: /What should I do today\?/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Answered from your profile with built-in rules/i),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText(/Stay indoors today and use a fitted mask/i),
    ).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it("renders Learn page without a profile, with accessible US AQI table, and passes jest-axe", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ mode: "off", message: "off" }), {
            status: 200,
          }),
      ),
    );

    const { container } = render(<LearnPage />);

    expect(
      screen.getByRole("heading", {
        name: /How AQI, winter smog & our estimates work/i,
      }),
    ).toBeInTheDocument();

    const table = screen.getByRole("table", {
      name: /US Air Quality Index \(AQI\) categories used in this app/i,
    });
    expect(table).toBeInTheDocument();
    expect(screen.getAllByRole("row").length).toBe(7); // 1 header + 6 AQI categories

    expect(await axe(container)).toHaveNoViolations();
  });
});
