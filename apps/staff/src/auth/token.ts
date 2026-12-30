import type { IsoTime } from "@agri/api";
import { now, toMs } from "@agri/shared";

interface Saved {
  token: string;
  /** Null for a test person. */
  expiresAt: IsoTime | null;
}

const KEY = "agri-staff-session";
/** Undefined until it is read. It also keeps the person signed in where local storage is blocked. */
let saved: Saved | null | undefined;

function read(): Saved | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Saved> | null;
    return typeof value?.token === "string" ? { token: value.token, expiresAt: value.expiresAt ?? null } : null;
  } catch {
    return null; // Blocked, or changed by hand.
  }
}

/** In local storage: closing the browser keeps it, because staff have their own phones. All tabs are the same person. */
export function saveToken(value: Saved | null): void {
  saved = value;
  try {
    if (value === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(value));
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

/** Runs after another tab signed in or out. It only reads, so it never undoes what that tab saved. */
export function onOtherTab(changed: () => void): void {
  window.addEventListener("storage", ({ key }) => {
    // The key is null when all storage was cleared.
    if (key !== KEY && key !== null) return;
    const before = saved?.token;
    saved = read();
    if (saved?.token !== before) changed();
  });
}
