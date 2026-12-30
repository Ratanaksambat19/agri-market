import type { CDPSession, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** Real fingers, so the browser also scrolls. */
const touch = (cdp: CDPSession, type: "touchStart" | "touchMove" | "touchEnd", ...fingers: [x: number, y: number][]) =>
  cdp.send("Input.dispatchTouchEvent", { type, touchPoints: fingers.map(([x, y], id) => ({ x, y, id })) });

async function drag(cdp: CDPSession, dx: number, dy: number, steps = 10) {
  await touch(cdp, "touchStart", [150, 300]);
  for (let step = 1; step <= steps; step++) await touch(cdp, "touchMove", [150 + (dx * step) / steps, 300 + (dy * step) / steps]);
}
const main = (page: Page) => page.getByRole("main");
const refreshed = (page: Page, times: number) => expect(page.getByText(`Refreshed: ${times}.`)).toHaveCount(1);
const loading = (page: Page) => main(page).getByRole("status").filter({ hasText: "Loading" });

test.beforeEach(async ({ page }) => {
  // A link, so there is a screen to swipe back to.
  await page.goto("/dev/ui");
  await page.getByRole("link", { name: "PullToRefresh" }).click();
  await refreshed(page, 0);
  // The page gets no touches while it slides in.
  await page.waitForTimeout(700);
});

test("a pull from the top refreshes once", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await drag(cdp, 0, 50);
  await touch(cdp, "touchEnd");
  await page.waitForTimeout(300);
  await refreshed(page, 0);
  await drag(cdp, 5, 120);
  await touch(cdp, "touchEnd");
  await refreshed(page, 1);
  await expect(loading(page)).toHaveCount(1);
  await drag(cdp, 0, 120);
  await touch(cdp, "touchEnd");
  await expect(loading(page)).toHaveCount(0);
  await refreshed(page, 1);
});

test("quick scrolls up to the top do not refresh, but a pull after them does", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  const top = () => main(page).evaluate((one) => one.scrollTop);
  await main(page).evaluate((one) => (one.scrollTop = 900));
  await page.waitForTimeout(100);
  let atTop = 0;
  for (let flick = 0; flick < 12 && atTop < 3; flick++) {
    await drag(cdp, 0, 250, 5);
    await touch(cdp, "touchEnd");
    if ((await top()) === 0) atTop++;
  }
  // Some of them began while the page had just arrived.
  expect(atTop).toBe(3);
  await page.waitForTimeout(600);
  await refreshed(page, 0);
  await drag(cdp, 0, 120);
  await touch(cdp, "touchEnd");
  await refreshed(page, 1);
});

test("a swipe to the right still goes back, and refreshes nothing", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await drag(cdp, 200, 60);
  await expect(page.locator("[inert]")).toHaveCount(1);
  await touch(cdp, "touchEnd");
  await expect(page).toHaveURL(/\/dev\/ui$/);
});
