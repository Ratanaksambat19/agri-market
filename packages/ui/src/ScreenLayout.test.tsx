// @vitest-environment happy-dom
import { act, Activity, type ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { ScreenLayout } from "./ScreenLayout";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
// The real one needs the router of Next.js. Like this one, it does nothing after a click that was stopped.
vi.mock("next/link", () => ({
  default: ({ href, onClick, children }: ComponentProps<"a">) => (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) router.push(href);
        event.preventDefault();
      }}
    >
      {children}
    </a>
  ),
}));
// Only its place is tested here, so changes to the bar itself do not matter.
vi.mock("./OfflineBar", () => ({ OfflineBar: () => <aside /> }));

withPage();

it("has the offline bar between the header and the content", () => {
  show(<ScreenLayout title="Title">text</ScreenLayout>);
  expect(document.querySelector("header + aside + main")).not.toBeNull();
});

it("keeps the tabs in the page, and hides them only with the keyboard", () => {
  show(<ScreenLayout title="Title" tabs={<nav />}>text</ScreenLayout>);
  expect(document.querySelector("nav")!.parentElement!.className).toBe("in-data-keyboard:hidden");
});

it("comes back to the same place after another screen, when the browser has lost it", () => {
  const screen = (mode: "visible" | "hidden") => show(<Activity mode={mode}><ScreenLayout title="Title">text</ScreenLayout></Activity>);
  screen("visible");
  const main = document.querySelector("main")!;
  expect(main.scrollTop).toBe(0);
  main.scrollTop = 480;
  act(() => void main.dispatchEvent(new Event("scroll")));
  screen("hidden");
  main.scrollTop = 0;
  screen("visible");
  expect(main.scrollTop).toBe(480);
});

describe("back", () => {
  const tapBack = () => act(() => document.querySelector<HTMLElement>("header a")!.click());

  /** A slow finger, far to the right. */
  async function swipe() {
    const target = document.querySelector("main")!;
    const touch = (type: string, x: number) =>
      target.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { touches: [{ clientX: x, clientY: 300 }] }));
    await act(async () => {
      for (const x of [100, 150, 900, 901]) touch(x === 100 ? "touchstart" : "touchmove", x);
      touch("touchend", 901);
    });
  }

  it.each([
    ["the button", tapBack],
    ["a swipe", swipe],
  ])("%s asks first, and stays on the screen after false", async (_name, goBack) => {
    // happy-dom has no animations.
    vi.spyOn(Element.prototype, "animate").mockReturnValue({ finished: Promise.resolve() } as unknown as Animation);
    vi.spyOn(Element.prototype, "getAnimations").mockReturnValue([]);
    router.push.mockClear();
    const onBack = vi.fn(() => false);
    const screen = (ask?: () => boolean) => show(<ScreenLayout title="Title" back="/list" onBack={ask}>text</ScreenLayout>);
    screen(onBack);
    await goBack();
    expect(onBack).toHaveBeenCalledOnce();
    expect(router.push).not.toHaveBeenCalled();
    // Nothing is left of the swipe.
    expect(document.querySelector("[inert]")).toBeNull();
    expect(document.querySelector<HTMLElement>("main")!.parentElement!.style.transform).toBe("");

    screen(() => true);
    await goBack();
    expect(router.push).toHaveBeenCalledOnce();
    // A new screen without the question, because a swipe leaves the old one at the side.
    router.push.mockClear();
    show(null);
    screen();
    await goBack();
    expect(router.push.mock.calls[0][0]).toBe("/list");
  });
});
