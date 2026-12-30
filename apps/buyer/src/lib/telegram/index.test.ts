import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { showBackButton } from ".";

let handlers: (() => void)[];
let shown: boolean;
const press = () => handlers.forEach((handler) => handler());

beforeEach(() => {
  handlers = [];
  shown = false;
  const BackButton = {
    show: () => (shown = true),
    hide: () => (shown = false),
    onClick: (handler: () => void) => handlers.push(handler),
    offClick: (handler: () => void) => (handlers = handlers.filter((each) => each !== handler)),
  };
  vi.stubGlobal("window", { Telegram: { WebApp: { platform: "ios", isVersionAtLeast: () => true, BackButton } } });
});
afterEach(() => vi.unstubAllGlobals());

it("only the last one that shows the back button hears it", () => {
  const screen = vi.fn();
  const sheet = vi.fn();
  const hideScreen = showBackButton(screen);
  const hideSheet = showBackButton(sheet);
  press();
  expect([sheet, screen].map((each) => each.mock.calls.length)).toEqual([1, 0]);
  hideSheet();
  expect(shown).toBe(true);
  press();
  expect([sheet, screen].map((each) => each.mock.calls.length)).toEqual([1, 1]);
  hideScreen();
  expect(shown).toBe(false);
  expect(handlers).toEqual([]);
});

it("a sheet on a screen without a back button shows it, and hides it again", () => {
  const hide = showBackButton(() => {});
  expect(shown).toBe(true);
  hide();
  expect(shown).toBe(false);
});
