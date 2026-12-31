import type { Page } from "@playwright/test";
import { expect, test, title, type Scenario } from "./fixtures";

// How the pull itself feels is in ui-10-pull-to-refresh.spec.ts. This is about every screen that has one.

/** Each with what a pull must ask the server for. The forms have none: they hold what the person is typing. */
const SCREENS: [Scenario, path: string, asksFor: RegExp][] = [
  ["day1", "/sales", /\/staff\/sales(\?|$)/],
  ["day1", "/sales/SO-0031", /\/staff\/sales\/SO-0031$/],
  ["day1", "/sales/SO-0031/orders", /\/SO-0031\/order-totals$/],
  ["day1", "/sales/SO-0033/edit/items", /\/staff\/items(\?|$)/],
  ["day1", "/sales/SO-0033/edit/check", /\/SO-0033\/post-preview$/],
  ["day1", "/items", /\/staff\/items(\?|$)/],
  ["day1", "/account", /\/staff\/me$/],
  ["day2", "/sales/SO-0031", /\/staff\/sales\/SO-0031$/],
  ["day2", "/sales/SO-0031/sorting", /\/SO-0031\/sorting-list(\?|$)/],
  ["day2", "/deliveries", /\/staff\/deliveries(\?|$)/],
  ["day2", "/deliveries/SO-0031", /\/staff\/deliveries(\?|$)/],
  ["day2", "/deliveries/SO-0031/sen_sok", /\/SO-0031\/sen_sok$/],
  ["day2", "/deliveries/SO-0032/sen_sok", /\/SO-0032\/sen_sok\/orders(\?|$)/],
  ["day2", "/deliveries/SO-0032/sen_sok/finish", /\/SO-0032\/sen_sok\/summary$/],
  ["day2", "/handover/sen_sok/0147", /\/orders\/0147\/handover$/],
];

/** A real finger, so the browser could also scroll. Starts below the search field, where a pull does nothing. */
async function pullDown(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const { y } = (await page.getByRole("main").filter({ visible: true }).boundingBox())!;
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...touchPoints: { x: number; y: number }[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", { x: 195, y: y + 150 });
  for (let step = 1; step <= 10; step++) await touch("touchMove", { x: 195, y: y + 150 + 14 * step });
  await touch("touchEnd");
}

for (const [scenario, path, asksFor] of SCREENS) {
  test.describe(scenario, () => {
    test.use({ person: "distributor-sen-sok", scenario });
    test(`a pull loads ${path} again`, async ({ page }) => {
      await page.goto(path);
      await expect(title(page)).toBeVisible();
      await page.waitForLoadState("networkidle");
      // The page gets no touches while it slides in.
      await page.waitForTimeout(700);
      const spinner = page.getByRole("main").getByRole("status").filter({ hasText: "Loading" });
      await expect(spinner).toHaveCount(0);
      const asked = page.waitForRequest((request) => asksFor.test(request.url()), { timeout: 3000 });
      await pullDown(page);
      await expect(spinner).toHaveCount(1);
      await asked;
      await expect(spinner).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Something went wrong" })).toHaveCount(0);
    });
  });
}
