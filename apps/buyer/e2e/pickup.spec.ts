import type { Page } from "@playwright/test";
import { button, expect, test } from "./fixtures";

// BUYER-7

const control = (page: Page, name: string, data: object) => page.context().request.post(`/__mock/${name}`, { data });
const code = (page: Page) => page.getByRole("img", { name: "Pickup QR code" });
const goods = (page: Page, sale: string) => page.getByRole("region", { name: sale });

test.describe("partly ready", () => {
  test.use({ scenario: "day2" });

  test("BUYER-7: shows the number, the code, and only the goods and money of what is ready", async ({ page }) => {
    await page.goto("/orders/0147");
    await page.getByRole("link", { name: "Show pickup code" }).click();
    await expect(page).toHaveURL(/\/orders\/0147\/pickup$/);
    const main = page.getByRole("main").filter({ visible: true });
    await expect(main.getByRole("heading", { name: "0147", exact: true })).toBeVisible();
    await expect(main.getByText("Partly ready")).toBeVisible();
    await expect(code(page)).toBeVisible();
    // At least 200 px, so another phone reads it easily.
    expect((await code(page).boundingBox())!.width).toBeGreaterThanOrEqual(200);
    await expect(main.getByText("Cash or KHQR")).toBeVisible();
    await expect(main.getByText("6,800 ៛")).toBeVisible();
    await expect(main.getByText("National Bank of Cambodia (Sen Sok)")).toBeVisible();
    await expect(goods(page, "Cucumber and pumpkin")).toContainText("Pumpkin2 kg");
    await expect(goods(page, "Mixed vegetables")).toHaveCount(0);
    await expect(main.getByText("Not here yet: Mixed vegetables. You pay for that when it arrives.")).toBeVisible();
    await page.getByRole("link", { name: "Back" }).filter({ visible: true }).click();
    await expect(page).toHaveURL(/\/orders\/0147$/);
  });

  test("BUYER-7: opens the map", async ({ page }) => {
    await page.goto("/orders/0147/pickup");
    await page.context().route("https://maps.app.goo.gl/**", (route) => route.fulfill({ body: "map" }));
    const popup = page.waitForEvent("popup");
    await button(page, "Open in maps").click();
    await expect(await popup).toHaveURL(/^https:\/\/maps\.app\.goo\.gl\//);
  });

  test("BUYER-7: paying for the first goods shows Paid, and that more will come", async ({ page }) => {
    await page.goto("/orders/0147/pickup");
    await expect(code(page)).toBeVisible();
    await control(page, "pay", { orderNumber: "0147", method: "CASH" });
    await expect(page.getByRole("heading", { name: "Paid", exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("You paid 6,800 ៛ for 3 kg. We are still waiting for your other goods.")).toBeVisible();
    await expect(code(page)).toHaveCount(0);
    await expect(button(page, "Open in maps")).toHaveCount(0);
    // No empty bar at the bottom either.
    const box = (await page.getByRole("main").filter({ visible: true }).boundingBox())!;
    expect(box.y + box.height).toBe(page.viewportSize()!.height);
  });

  test("BUYER-7: goods that arrive while the code is open come with it", async ({ page }) => {
    await page.goto("/orders/0147/pickup");
    await expect(goods(page, "Cucumber and pumpkin")).toBeVisible();
    await control(page, "arrive", { saleNumber: "SO-0031", pointId: "sen_sok" });
    await expect(goods(page, "Mixed vegetables")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("main").getByText("22,300 ៛")).toBeVisible();
    await expect(page.getByText(/^Not here yet/)).toHaveCount(0);
  });
});

test.describe("ready", () => {
  test.use({ scenario: "day2-pickup" });

  test("BUYER-7: changes to Paid by itself", async ({ page }) => {
    await page.goto("/orders/0147/pickup");
    await expect(page.getByRole("main").getByText("Ready for pickup")).toBeVisible();
    await control(page, "pay", { orderNumber: "0147", method: "KHQR" });
    await expect(page.getByRole("heading", { name: "Paid", exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("You paid 22,300 ៛ for 8 kg.")).toBeVisible();
    await page.getByRole("link", { name: "View order" }).click();
    await expect(page).toHaveURL(/\/orders\/0147$/);
  });

  test("BUYER-7: keeps the phone on only while the code shows", async ({ page }) => {
    await page.addInitScript(() => {
      const state = Object.assign(window, { locks: 0 });
      Object.defineProperty(navigator, "wakeLock", {
        value: {
          request: async () => {
            state.locks++;
            const lock = { released: false, release: async () => { if (!lock.released) state.locks--; lock.released = true; } };
            return lock;
          },
        },
      });
    });
    const locks = () => page.evaluate(() => (window as unknown as { locks: number }).locks);
    await page.goto("/orders/0147");
    await page.getByRole("link", { name: "Show pickup code" }).click();
    await expect(code(page)).toBeVisible();
    await expect.poll(locks).toBe(1);
    await page.getByRole("link", { name: "Back" }).filter({ visible: true }).click();
    await expect(page).toHaveURL(/\/orders\/0147$/);
    await expect.poll(locks).toBe(0);
  });
});

test.describe("without a signal", () => {
  test.use({ scenario: "day2-pickup", expectedProblem: /ERR_INTERNET_DISCONNECTED|Failed to load resource/ });

  test("BUYER-7: the code opens again after it was opened once", async ({ page, context }) => {
    await page.goto("/orders/0147");
    await page.getByRole("link", { name: "Show pickup code" }).click();
    await expect(code(page)).toBeVisible();
    const before = await code(page).innerHTML();
    await context.setOffline(true);
    // Longer than the time between two refreshes.
    await page.waitForTimeout(12_000);
    await expect(code(page)).toBeVisible();
    await page.getByRole("link", { name: "Back" }).filter({ visible: true }).click();
    await expect(page).toHaveURL(/\/orders\/0147$/);
    await page.getByRole("link", { name: "Show pickup code" }).click();
    await expect(code(page)).toBeVisible();
    expect(await code(page).innerHTML()).toBe(before);
    await expect(page.getByRole("main").filter({ visible: true }).getByText("22,300 ៛")).toBeVisible();
  });
});

test.describe("before the goods arrive", () => {
  test.use({ scenario: "day1-closed" });

  test("BUYER-7: says that it is too early", async ({ page }) => {
    await page.goto("/orders/0147/pickup");
    await expect(page.getByRole("heading", { name: "Not ready for pickup yet" })).toBeVisible();
    await expect(code(page)).toHaveCount(0);
    await page.getByRole("link", { name: "View order" }).click();
    await expect(page).toHaveURL(/\/orders\/0147$/);
  });
});
