// @vitest-environment happy-dom
import { setLocale } from "@agri/shared";
import { act } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { OfflineBar } from "./OfflineBar";

withPage();
beforeEach(() => setLocale("en"));
afterEach(() => vi.restoreAllMocks());

const status = () => document.querySelector("[role=status]")!.textContent;
/** What a phone does: the new value first, then the event. */
function turn(online: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  act(() => void window.dispatchEvent(new Event(online ? "online" : "offline")));
}

it("shows while the phone is offline, each time", () => {
  show(<OfflineBar />);
  for (let time = 1; time <= 2; time++) {
    expect(status()).toBe("");
    turn(false);
    expect(status()).toBe("You are offline");
    turn(true);
  }
  expect(status()).toBe("");
});

it("shows at once when the app opens on an offline phone, but not in the page from the server", () => {
  turn(false);
  expect(renderToString(<OfflineBar />)).not.toContain("You are offline");
  show(<OfflineBar />);
  expect(status()).toBe("You are offline");
});
