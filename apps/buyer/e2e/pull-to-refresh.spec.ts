import type { Page } from "@playwright/test";
import { chooseFiveKg, expect, openSale, test, type Scenario } from "./fixtures";

/** Every screen with a pull, and what it must ask the server for. */
const SCREENS: [Scenario, path: string, ...asksFor: RegExp[]][] = [
  ["day1", "/sales", /\/buyer\/sales$/],
  ["day1", "/sales/SO-0031", /\/buyer\/sales\/SO-0031$/],
  ["day1", "/basket", /\/buyer\/sales\/SO-0031$/],
  ["day1", "/orders", /\/buyer\/orders(\?|$)/],
  ["day1", "/profile", /\/buyer\/me$/, /\/buyer\/dropoff-points$/],
  ["day2", "/orders/0147", /\/buyer\/orders\/0147$/],
  // The code too, for a buyer whose code does not scan.
  ["day2", "/orders/0147/pickup", /\/buyer\/orders\/0147$/, /\/orders\/0147\/pickup-code$/],
];

/** A real finger, from just below the header, so the browser could also scroll. */
async function pullDown(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const { y } = (await page.getByRole("main").filter({ visible: true }).boundingBox())!;
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...touchPoints: { x: number; y: number }[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", { x: 195, y: y + 6 });
  for (let step = 1; step <= 10; step++) await touch("touchMove", { x: 195, y: y + 6 + 14 * step });
  await touch("touchEnd");
}

for (const [scenario, path, ...asksFor] of SCREENS) {
  test.describe(scenario, () => {
    test.use({ scenario });
    test(`a pull loads ${path} again`, async ({ page }) => {
      if (path === "/basket") {
        await openSale(page);
        await chooseFiveKg(page);
      } else await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      // The page gets no touches while it slides in.
      await page.waitForTimeout(700);
      const spinner = page.getByRole("main").getByRole("status").filter({ hasText: "Loading" });
      await expect(spinner).toHaveCount(0);
      const asked = asksFor.map((url) => page.waitForRequest((request) => url.test(request.url()), { timeout: 3000 }));
      await pullDown(page);
      await expect(spinner).toHaveCount(1);
      await Promise.all(asked);
      await expect(spinner).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Something went wrong" })).toHaveCount(0);
    });
  });
}
