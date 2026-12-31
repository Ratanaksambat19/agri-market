import type { Page } from "@playwright/test";
import type { BuyerOrder, BuyerOrderPage } from "@agri/api";
import { expect, test } from "./fixtures";

// BUYER-8

const group = (page: Page, name: string) => page.locator("section").filter({ has: page.getByRole("heading", { name }) });
const card = (page: Page, number: string) => page.getByRole("link", { name: new RegExp(`Order ${number},`) });

/** Changes the list that the server gives. */
async function changeOrders(page: Page, change: (orders: BuyerOrder[]) => BuyerOrder[]) {
  await page.route("**/api/v1/buyer/orders", async (route) => {
    const response = await route.fetch();
    const { orders } = (await response.json()) as BuyerOrderPage;
    await route.fulfill({ response, json: { orders: change(orders), nextCursor: null } });
  });
}

test.describe("without orders", () => {
  test.use({ scenario: "empty" });

  test("says so", async ({ page }) => {
    await page.goto("/orders");
    await expect(page.getByRole("heading", { name: "No orders yet" })).toBeVisible();
    await page.getByRole("link", { name: "See open sales" }).click();
    await expect(page).toHaveURL(/\/sales$/);
  });
});

test.describe("on the second day", () => {
  test.use({ scenario: "day2" });

  test("BUYER-8: current orders are apart from past ones, with the names of all their sales", async ({ page }) => {
    await page.goto("/orders");
    const current = group(page, "Current").getByRole("link");
    await expect(current).toHaveCount(1);
    await expect(current).toContainText("Mixed vegetables");
    await expect(current).toContainText("Cucumber and pumpkin");
    await expect(current).toContainText(/Order 0147, National Bank of Cambodia \(Sen Sok\), \d\d\/\d\d\/\d{4}/);
    await expect(current).toContainText("8 kg, pay on pickup 22,300 ៛");
    await expect(group(page, "Past").getByRole("link")).toHaveCount(3);
  });

  test("BUYER-8: two pickup days, and names that are too long for one line", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const name = "Mixed vegetables, herbs and early mangoes from three villages in Kampong Thom";
    await changeOrders(page, (orders) =>
      orders.map((order) => {
        order.parts.forEach((part, index) => {
          part.pickupDate = index === 0 ? "2026-12-29" : "2026-12-30";
          if (index === 0) part.saleName = name;
        });
        return order;
      }),
    );
    await page.goto("/orders");
    await expect(card(page, "0147")).toContainText("29/12/2026 and 30/12/2026");
    const title = page.getByText(name).first();
    // Higher than two lines, and inside the screen.
    expect((await title.boundingBox())!.height).toBeGreaterThan(52);
    expect(await page.getByRole("main").evaluate((main) => main.scrollWidth <= main.clientWidth)).toBe(true);
    expect(await title.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  });

  test("BUYER-8: only what is still open is to be paid", async ({ page }) => {
    await changeOrders(page, ([first, second, third]) => {
      first.parts[0].status = "paid";
      second.status = "past";
      second.parts.forEach((part) => (part.status = "not_collected"));
      return [first, second, third];
    });
    await page.goto("/orders");
    await expect(group(page, "Current").getByRole("link")).toContainText("3 kg, pay on pickup 6,800 ៛");
    const past = group(page, "Past").getByRole("link");
    await expect(past).toHaveCount(2);
    await expect(past.filter({ hasText: "Past order" })).toHaveCount(1);
    await expect(group(page, "Past").getByText(/pay on pickup/)).toHaveCount(0);
  });

  test("BUYER-8: a payment moves the order to Past by itself", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/orders");
    await expect(card(page, "0147")).toContainText("Partly ready");
    await page.context().request.post("/__mock/arrive", { data: { saleNumber: "SO-0031", pointId: "sen_sok" } });
    await page.context().request.post("/__mock/pay", { data: { orderNumber: "0147" } });
    await expect(group(page, "Past").getByRole("link")).toHaveCount(4, { timeout: 15_000 });
    await expect(group(page, "Current")).toHaveCount(0);
    await expect(card(page, "0147")).toContainText("8 kg, 22,300 ៛");
  });
});

test.describe("many orders", () => {
  test.use({ scenario: "day2", expectedProblem: /503/ });

  test("BUYER-8: older orders load on the way down, and Back returns to the same place", async ({ page }) => {
    let isBroken = true;
    const last = 9;
    await page.route(/\/api\/v1\/buyer\/orders(\?.*)?$/, async (route) => {
      const cursor = new URL(route.request().url()).searchParams.get("cursor");
      if (cursor && isBroken) return route.fulfill({ status: 503, body: "" });
      const response = await route.fetch({ url: route.request().url().split("?")[0] });
      const paid = ((await response.json()) as BuyerOrderPage).orders.find(({ status }) => status === "paid")!;
      const first = cursor ? last : last + 20;
      const orders = Array.from({ length: cursor ? last : 20 }, (_, index) => ({ ...paid, number: String(first - index).padStart(4, "0") }));
      await route.fulfill({ response, json: { orders, nextCursor: cursor ? null : last + 1 } });
    });
    await page.goto("/orders");
    await expect(card(page, "0029")).toBeVisible();
    await card(page, "0010").scrollIntoViewIfNeeded();
    await expect(page.getByText("Older orders did not load.")).toBeVisible({ timeout: 10_000 });
    isBroken = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await card(page, "0001").scrollIntoViewIfNeeded();
    await expect(card(page, "0001")).toBeInViewport();
    await page.getByRole("main").evaluate((main) => main.scrollBy(0, -300));
    const place = () => page.getByRole("main").filter({ visible: true }).evaluate((main) => main.scrollTop);
    const before = await place();
    expect(before).toBeGreaterThan(1000);

    await page.route("**/api/v1/buyer/orders/0003", async (route) => {
      const response = await route.fetch({ url: route.request().url().replace("0003", "0072") });
      await route.fulfill({ response, json: { ...(await response.json()), number: "0003" } });
    });
    await card(page, "0003").click();
    await expect(page).toHaveURL(/\/orders\/0003$/);
    await expect(page.getByRole("heading", { name: "Order 0003" })).toBeVisible();
    await page.getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/orders$/);
    await expect(card(page, "0003")).toBeInViewport();
    expect(Math.abs((await place()) - before)).toBeLessThan(150);
  });
});
