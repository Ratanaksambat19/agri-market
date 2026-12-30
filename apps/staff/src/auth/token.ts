import type { IsoTime } from "@agri/api";
import { now, toMs } from "@agri/shared";

interface Saved {
  token: string;
  /** Null for a test person. */
  expiresAt: IsoTime | null;
}

const KEY = "agri-staff-session";
/** Undefined until it is read. It also keeps the person signed in where session storage is blocked. */
let saved: Saved | null | undefined;

function read(): Saved | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<Saved> | null;
    return typeof value?.token === "string" ? { token: value.token, expiresAt: value.expiresAt ?? null } : null;
  } catch {
    return null; // Blocked, or changed by hand.
  }
}

/** In session storage: a reload keeps it, closing the tab ends it, and each tab can be someone else. */
export function saveToken(value: Saved | null): void {
  saved = value;
  try {
    if (value === null) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Kept in memory until the page is closed.
  }
}

/** Null when signed out, or when the server would no longer accept it. */
export function getToken(): string | null {
  if (saved === undefined) saved = read();
  if (!saved) return null;
  return saved.expiresAt !== null && toMs(saved.expiresAt) <= now() ? null : saved.token;
}
