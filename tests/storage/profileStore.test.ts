import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  PROFILE_STORAGE_KEY,
  PROFILE_BACKUP_PREFIX,
  readProfile,
  saveProfile,
  clearProfile,
} from "@/lib/storage/profileStore";
import { makeValidProfile } from "../fixtures";

describe("profileStore", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("returns null when no profile is saved", () => {
    const res = readProfile();
    expect(res).toEqual({ ok: true, data: null });
  });

  it("saves and reads back a valid profile with rounded coordinates", () => {
    const p = makeValidProfile();
    const saved = saveProfile(p);
    expect(saved.ok).toBe(true);
    if (saved.ok) {
      expect(saved.data.location.latitude).toBe(28.61);
      expect(saved.data.location.longitude).toBe(77.21);
    }

    const read = readProfile();
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.data?.location.label).toBe("Delhi, India");
      expect(read.data?.location.latitude).toBe(28.61);
    }
  });

  it("recovers cleanly from corrupted JSON by moving it to a backup key", () => {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, "{not valid json!!!");
    const res = readProfile();
    expect(res).toEqual({ ok: true, data: null, recovered: true });
    expect(window.localStorage.getItem(PROFILE_STORAGE_KEY)).toBeNull();

    const keys = Object.keys(window.localStorage);
    expect(keys.some((k) => k.startsWith(PROFILE_BACKUP_PREFIX))).toBe(true);
  });

  it("recovers cleanly from schema-invalid JSON by moving it to a backup key", () => {
    window.localStorage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({ location: { label: "X", latitude: 999, longitude: 0 } })
    );
    const res = readProfile();
    expect(res).toEqual({ ok: true, data: null, recovered: true });
    expect(window.localStorage.getItem(PROFILE_STORAGE_KEY)).toBeNull();

    const keys = Object.keys(window.localStorage);
    expect(keys.some((k) => k.startsWith(PROFILE_BACKUP_PREFIX))).toBe(true);
  });

  it("returns a typed error when localStorage quota is exceeded on save", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    });

    const p = makeValidProfile();
    const res = saveProfile(p);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("QuotaExceededError");
    }
  });

  it("clears the profile cleanly", () => {
    saveProfile(makeValidProfile());
    const cleared = clearProfile();
    expect(cleared).toEqual({ ok: true, data: null });
    expect(readProfile()).toEqual({ ok: true, data: null });
  });
});
