import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { AppStateProvider } from "@/components/shell";
import SummaryPage from "@/app/summary/page";
import { saveProfile } from "@/lib/storage/profileStore";
import { makeValidProfile } from "../fixtures";

expect.extend(toHaveNoViolations);

vi.mock("next/navigation", () => ({
  usePathname: () => "/summary",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("Summary page", () => {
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

  it("renders summary plan, copies plain text containing disclaimer, validates JSON import, and passes jest-axe", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText: writeTextMock },
    });

    const { container } = render(
      <AppStateProvider>
        <SummaryPage />
      </AppStateProvider>,
    );

    expect(
      screen.getByRole("heading", {
        name: /Printable family & household plan/i,
      }),
    ).toBeInTheDocument();

    // Content is visible on screen (print-only rules do not hide screen content)
    expect(screen.getByText(/5 key actions today/i)).toBeVisible();

    // Copy as text contains disclaimer
    fireEvent.click(screen.getByRole("button", { name: /Copy as text/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });
    const copiedText = writeTextMock.mock.calls[0][0] as string;
    expect(copiedText).toContain("General guidance only, not medical advice.");

    // Import validation: invalid JSON
    const fileInput = screen.getByLabelText(/Import profile JSON file/i);
    const badFile = new File(["{bad json"], "bad.json", {
      type: "application/json",
    });
    Object.defineProperty(badFile, "text", {
      value: async () => "{bad json",
    });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(
      await screen.findByText(/Could not parse JSON file/i),
    ).toBeInTheDocument();

    // Import validation: oversized (> 200 KB)
    const bigFile = new File(["{}"], "big.json", { type: "application/json" });
    Object.defineProperty(bigFile, "size", { value: 250 * 1024 });
    fireEvent.change(fileInput, { target: { files: [bigFile] } });
    expect(await screen.findByText(/larger than 200 KB/i)).toBeInTheDocument();

    // Import validation: valid profile
    const validProfile = makeValidProfile();
    validProfile.location.label = "Lucknow, India";
    const validStr = JSON.stringify(validProfile);
    const goodFile = new File([validStr], "good.json", {
      type: "application/json",
    });
    Object.defineProperty(goodFile, "text", {
      value: async () => validStr,
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });
    expect(
      await screen.findByText(/Profile imported and saved/i),
    ).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });
});
