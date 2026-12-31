import type { Page } from "@playwright/test";
import { button, expect, fillSampleBasket, test } from "./fixtures";

// QA-4. More cases of ordering are in checkout.spec.ts.

const slowDown = (page: Page, ms: number) => page.context().request.post("/__mock/delay", { data: { ms } });
const ORDER_PAGE = /\/orders\/\d{4}\?placed=1/;

/** How often the app sends an order, and with how many different keys. */
function watch(page: Page) {
  const sent = { count: 0, keys: new Set<string>(), token: "" };
  page.on("request", (request) => {
    sent.token = request.headers()["authorization"] ?? sent.token;
    if (request.method() !== "POST" || !request.url().endsWith("/buyer/orders")) return;
    sent.count++;
    sent.keys.add(request.headers()["idempotency-key"]);
  });
  const orders = async () => {
    const answer = await page.context().request.get("/api/v1/buyer/orders", { headers: { Authorization: sent.token } });
    return ((await answer.json()) as { orders: unknown[] }).orders.length;
  };
  return { sent, orders };
}

test("order: with answers of 3 seconds it says that it is busy, and is sent once", async ({ page }) => {
  const { sent, orders } = watch(page);
  await fillSampleBasket(page);
  const before = await orders();
  const order = button(page, "Order 22,300 ៛");
  await expect(order).toBeEnabled();
  await slowDown(page, 3000);
  await order.evaluate((one: HTMLElement) => (one.click(), one.click()));
  await expect(page.locator('[aria-busy="true"]').filter({ visible: true }).first()).toBeVisible({ timeout: 500 });
  await page.waitForTimeout(1000);
  for (const one of await order.all()) await one.click({ force: true, timeout: 500 }).catch(() => {});
  await slowDown(page, 0);
  await expect(page).toHaveURL(ORDER_PAGE, { timeout: 15_000 });
  expect(sent.count).toBe(1);
  expect((await orders()) - before).toBe(1);
});

test.describe("a connection that is cut", () => {
  test.use({ expectedProblem: /Failed to load resource/ });
  test("order: saved, but the answer never comes. Trying again does not order twice", async ({ page }) => {
    const { sent, orders } = watch(page);
    await fillSampleBasket(page);
    const before = await orders();
    await page.route("**/api/v1/buyer/**", async (route) => {
      if (route.request().method() === "POST" && route.request().url().endsWith("/buyer/orders")) await route.fetch();
      await route.abort();
    });
    await button(page, "Order 22,300 ៛").click();
    await expect(page.getByText("You will not get two orders.")).toBeVisible({ timeout: 15_000 });
    expect((await orders()) - before).toBe(1);
    await page.unroute("**/api/v1/buyer/**");
    await button(page, "Order 22,300 ៛").click();
    await expect(page).toHaveURL(ORDER_PAGE);
    expect(sent.keys.size).toBe(1);
    expect((await orders()) - before).toBe(1);
  });
});

test.describe("with answers of 3 seconds", () => {
  test.use({ scenario: "day2" });
  test("each screen shows at once that it is loading, and then its data", async ({ page }) => {
    test.setTimeout(120_000);
    for (const path of ["/sales", "/sales/SO-0032", "/orders", "/orders/0147", "/profile"]) {
      await slowDown(page, 3000);
      await page.goto(path, { waitUntil: "commit" });
      await expect(page.getByText("Loading").first(), path).toBeAttached({ timeout: 2000 });
      await slowDown(page, 0);
      await expect(page.getByText("Loading"), path).toHaveCount(0, { timeout: 15_000 });
      await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
    }
  });
});
