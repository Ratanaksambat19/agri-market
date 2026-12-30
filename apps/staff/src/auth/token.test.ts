// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const KEY = "agri-staff-session";
const TIME = "2026-12-28T04:40:00Z";

/** The app after opening or reloading it. */
async function reload() {
  vi.resetModules();
  return import("./token");
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse(TIME) });
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

it("keeps the token after a reload, until signing out", async () => {
  const first = await reload();
  expect(first.getToken()).toBeNull();
  first.saveToken({ token: "abc", expiresAt: "2026-12-28T16:40:00Z" });
  const second = await reload();
  expect(second.getToken()).toBe("abc");
  second.saveToken(null);
  expect(second.getToken()).toBeNull();
  expect((await reload()).getToken()).toBeNull();
});

it("forgets a token that is too old, but not one without an end", async () => {
  const { saveToken, getToken } = await reload();
  saveToken({ token: "abc", expiresAt: "2026-12-28T04:41:00Z" });
  expect(getToken()).toBe("abc");
  vi.setSystemTime(Date.parse("2026-12-28T04:41:00Z"));
  expect(getToken()).toBeNull();
  saveToken({ token: "viewer", expiresAt: null });
  expect(getToken()).toBe("viewer");
});

it("starts signed out when what was saved is broken", async () => {
  for (const text of ["{", "null", '{"token":1}', '"abc"']) {
    localStorage.setItem(KEY, text);
    expect((await reload()).getToken()).toBeNull();
  }
});

it("follows another tab that signs out, or signs in as someone else", async () => {
  await reload();
  const { startSession, signIn, getToken, useSession } = await import(".");
  const { changeNewSale, useNewSale } = await import("@/lib/newSale");
  // The browser tells every tab except the one that made the change.
  const otherTab = (token: string | null) => {
    if (token === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ token, expiresAt: null }));
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
  };
  startSession();
  signIn("abc");
  changeNewSale({ name: "Mixed vegetables" });

  otherTab(null);
  expect(getToken()).toBeNull();
  expect(useSession.getState()).toMatchObject({ signedIn: false, comeBack: false });
  expect(useNewSale.getState()).toEqual({});

  otherTab("abc");
  expect(getToken()).toBe("abc");
  expect(useSession.getState().signedIn).toBe(true);

  // Out and in again there, before this tab heard of it.
  changeNewSale({ name: "Mixed vegetables" });
  const { visit } = useSession.getState();
  otherTab("xyz");
  expect(getToken()).toBe("xyz");
  expect(useSession.getState().signedIn).toBe(true);
  expect(useSession.getState().visit).toBeGreaterThan(visit);
  expect(useNewSale.getState()).toEqual({});
  expect(localStorage.getItem(KEY)).toContain("xyz");
});
