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
  sessionStorage.clear();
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
    sessionStorage.setItem(KEY, text);
    expect((await reload()).getToken()).toBeNull();
  }
});
