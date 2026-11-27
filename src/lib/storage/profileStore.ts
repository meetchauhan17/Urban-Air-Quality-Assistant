import { useSyncExternalStore } from "react";
import { Profile, ProfileSchema, roundCoordinate } from "@/lib/domain";

export const PROFILE_STORAGE_KEY = "air-assistant:v1";
export const PROFILE_BACKUP_PREFIX = "air-assistant:v1:corrupted:";

export type StorageResult<T> =
  | { ok: true; data: T; recovered?: boolean }
  | { ok: false; error: string };

const listeners = new Set<() => void>();

// Cache last parsed snapshot so useSyncExternalStore gets referential equality
let cachedRaw: string | null | undefined = undefined;
let cachedProfile: Profile | null = null;

function notifyListeners() {
  cachedRaw = undefined;
  listeners.forEach((listener) => listener());
}

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Reads and validates the profile from localStorage.
 * If stored JSON is malformed or fails zod validation, moves it to a backup key
 * and returns `{ ok: true, data: null, recovered: true }`.
 */
export function readProfile(): StorageResult<Profile | null> {
  const storage = getStorage();
  if (!storage) {
    return { ok: true, data: null };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(PROFILE_STORAGE_KEY);
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Unable to read local storage",
    };
  }

  if (raw === null) {
    return { ok: true, data: null };
  }

  try {
    const parsedJson: unknown = JSON.parse(raw);
    const result = ProfileSchema.safeParse(parsedJson);
    if (!result.success) {
      moveCorruptedData(storage, raw);
      return { ok: true, data: null, recovered: true };
    }
    return { ok: true, data: result.data };
  } catch {
    moveCorruptedData(storage, raw);
    return { ok: true, data: null, recovered: true };
  }
}

function moveCorruptedData(storage: Storage, raw: string) {
  try {
    const backupKey = `${PROFILE_BACKUP_PREFIX}${Date.now()}`;
    storage.setItem(backupKey, raw);
    storage.removeItem(PROFILE_STORAGE_KEY);
  } catch {
    // Even if backup fails (e.g. quota full), try removing corrupted primary key
    try {
      storage.removeItem(PROFILE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

/**
 * Validates and saves the profile to localStorage.
 * Coordinates are rounded to 2 decimal places before persisting.
 */
export function saveProfile(input: Profile): StorageResult<Profile> {
  const normalized: Profile = {
    ...input,
    location: {
      ...input.location,
      latitude: roundCoordinate(input.location.latitude),
      longitude: roundCoordinate(input.location.longitude),
    },
    updatedAt: input.updatedAt || new Date().toISOString(),
  };

  const parsed = ProfileSchema.safeParse(normalized);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid profile data",
    };
  }

  const storage = getStorage();
  if (!storage) {
    return { ok: false, error: "Local storage is not available" };
  }

  try {
    const serialized = JSON.stringify(parsed.data);
    storage.setItem(PROFILE_STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedProfile = parsed.data;
    notifyListeners();
    return { ok: true, data: parsed.data };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: unknown }).message)
          : "Could not save profile (storage quota or access error)";
    return {
      ok: false,
      error: message,
    };
  }
}

/**
 * Clears the stored profile from localStorage.
 */
export function clearProfile(): StorageResult<null> {
  const storage = getStorage();
  if (!storage) {
    return { ok: true, data: null };
  }
  try {
    storage.removeItem(PROFILE_STORAGE_KEY);
    cachedRaw = null;
    cachedProfile = null;
    notifyListeners();
    return { ok: true, data: null };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Could not clear local storage",
    };
  }
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === PROFILE_STORAGE_KEY || e.key === null) {
      cachedRaw = undefined;
      callback();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function getSnapshot(): Profile | null {
  const storage = getStorage();
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(PROFILE_STORAGE_KEY);
  } catch {
    return null;
  }

  if (raw === cachedRaw) {
    return cachedProfile;
  }

  const res = readProfile();
  if (res.ok) {
    cachedRaw = res.data ? storage.getItem(PROFILE_STORAGE_KEY) : null;
    cachedProfile = res.data;
    return res.data;
  }
  return null;
}

function getServerSnapshot(): Profile | null {
  return null;
}

/**
 * SSR-safe hook to subscribe to the stored household & lifestyle profile.
 */
export function useProfile(): {
  profile: Profile | null;
  save: (profile: Profile) => StorageResult<Profile>;
  clear: () => StorageResult<null>;
} {
  const profile = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );
  return {
    profile,
    save: saveProfile,
    clear: clearProfile,
  };
}
