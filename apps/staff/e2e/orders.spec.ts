import type { Page } from "@playwright/test";
import { button, expect, test, title } from "./fixtures";

const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const rows = (page: Page) => main(page).getByRole("listitem");
const tab = (page: Page, name: string) => main(page).getByRole("tab", { name });
const notFinal = (page: Page) => page.getByText("Still open. The final numbers come after 15:00.");
const isOrders = (url: URL) => url.pathname.endsWith("/SO-0031/orders") && url.pathname.startsWith("/api/");
const scrollToEnd = (page: Page) => main(page).evaluate((area) => area.scrollTo(0, area.scrollHeight));

/** A new order at the first drop-off point. It is in the list after the next refresh, within 15 seconds. */
async function placeOrder(page: Page) {
  const answer = await page.request.post("/__mock/sell-out", { data: { saleNumber: "SO-0031" } });
  expect(await answer.json()).not.toBeNull();
}

test.describe("an open sale", () => {
  test.use({ person: "distributor" });

  test("shows how much of each item is ordered", async ({ page }) => {
    await page.goto("/sales/SO-0031/orders");
    await expect(title(page)).toHaveText("Orders");
    await expect(main(page)).toContainText("130 kg, 34 buyers");
    await expect(rows(page)).toHaveCount(5);
    await expect(rows(page).first()).toHaveText(/Morning glory\s*38 of 60 kg/);
    await expect(rows(page).first().locator("img")).toHaveAttribute("src", /morning-glory/);
    await expect(rows(page).first().getByRole("progressbar", { name: "Morning glory" })).toHaveAttribute("aria-valuenow", "63");
    await expect(notFinal(page)).toBeVisible();
  });

  test("shows every order, newest first, and keeps the tab in the address", async ({ page }) => {
    await page.goto("/sales/SO-0031/orders");
    await tab(page, "By buyer").click();
    await expect(page).toHaveURL(/\/sales\/SO-0031\/orders\?tab=buyer$/);
    await expect(rows(page)).toHaveCount(34);
    await expect(rows(page).first()).toHaveText(/0146 Rachana\s*Wat Phnom, ordered at 11:36\s*2 kg/);
    await expect(rows(page).nth(1)).toHaveText(/0145 Phalla\s*Sen Sok, ordered at 11:33\s*3 kg/);
    await page.reload();
    await expect(tab(page, "By buyer")).toHaveAttribute("aria-selected", "true");
    await expect(rows(page)).toHaveCount(34);
  });

  test("downloads the orders, and only the pressed button is busy", async ({ page }) => {
    await page.goto("/sales/SO-0031/orders");
    for (const [name, other, format] of [["Excel", "PDF", "XLSX"], ["PDF", "Excel", "PDF"]]) {
      await page.route("**/exports", async (route) => {
        await new Promise((done) => setTimeout(done, 700));
        await route.continue();
      });
      const sent = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/exports"));
      const file = page.waitForEvent("download");
      await button(page, name).click();
      expect((await sent).postDataJSON()).toEqual({ type: "ORDERS", format });
      await expect(button(page, name)).toBeDisabled();
      await expect(button(page, other)).toBeEnabled();
      expect((await file).suggestedFilename()).toBe(`SO-0031-orders.${format.toLowerCase()}`);
      await page.unroute("**/exports");
    }
  });

  test("a new order does not move the rows someone is reading", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/sales/SO-0031/orders?tab=buyer");
    await expect(rows(page)).toHaveCount(34);
    await main(page).evaluate((area) => area.scrollTo(0, 500));
    const reading = rows(page).filter({ hasText: "0129 Phirun" });
    const before = (await reading.boundingBox())!;
    await placeOrder(page);
    await expect(rows(page)).toHaveCount(35, { timeout: 20_000 });
    expect((await reading.boundingBox())!.y).toBeCloseTo(before.y, 0);
  });

  test("a new order shows at once for someone at the top of the list", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/sales/SO-0031/orders?tab=buyer");
    await expect(rows(page)).toHaveCount(34);
    await placeOrder(page);
    await expect(rows(page)).toHaveCount(35, { timeout: 20_000 });
    await expect(rows(page).first()).toBeInViewport();
    await expect(rows(page).first()).not.toContainText("0146");
  });

  test("a sale without orders says so on both tabs, and offers no files", async ({ page }) => {
    const draft = "/api/v1/staff/sales/SO-0033";
    const headers = { Authorization: "Bearer distributor" };
    const { version } = await (await page.request.get(draft, { headers })).json();
    expect((await page.request.post(`${draft}/publish`, { headers, data: { version } })).ok()).toBe(true);
    await page.goto("/sales/SO-0033/orders");
    const empty = page.getByRole("heading", { name: "No orders yet" });
    await expect(empty).toBeVisible();
    await tab(page, "By buyer").click();
    await expect(page).toHaveURL(/tab=buyer/);
    await expect(empty).toBeVisible();
    await expect(button(page, /Excel|PDF/)).toHaveCount(0);
  });
});

test.describe("a closed sale, with more than one page of orders", () => {
  test.use({ person: "viewer", scenario: "day1-closed" });

  test("loads more at the end of the list, and shows a viewer no files", async ({ page }) => {
    await page.goto("/sales/SO-0031/orders?tab=buyer");
    await expect(rows(page)).toHaveCount(50);
    await scrollToEnd(page);
    await expect(rows(page)).toHaveCount(52);
    await expect(rows(page).last()).toContainText("0092 Chantrea");
    await expect(page.getByText("Still open")).toHaveCount(0);
    await expect(button(page, /Excel|PDF/)).toHaveCount(0);
  });

  test.describe("when requests fail", () => {
    test.use({ requestsFail: true });

    test("the next page is not asked for without end, and can be tried again", async ({ page }) => {
      let asked = 0;
      await page.route((url) => isOrders(url) && url.searchParams.has("cursor"), (route) => {
        asked++;
        return route.fulfill({ status: 400, json: { code: "INVALID_INPUT" } });
      });
      await page.goto("/sales/SO-0031/orders?tab=buyer");
      await expect(rows(page)).toHaveCount(50);
      await scrollToEnd(page);
      await expect(main(page).getByRole("alert")).toContainText("The rest of the list could not be loaded");
      await page.waitForTimeout(1000);
      expect(asked).toBe(1);
      await page.unrouteAll();
      await button(page, "Try again").click();
      await expect(rows(page)).toHaveCount(52);
      await expect(main(page).getByRole("alert")).toHaveCount(0);
    });

    test("the first load can be tried again, and a failed refresh keeps the orders", async ({ page }) => {
      test.setTimeout(60_000);
      const refuse = () => page.route(isOrders, (route) => route.fulfill({ status: 400, json: { code: "INVALID_INPUT" } }));
      await refuse();
      await page.goto("/sales/SO-0031/orders?tab=buyer");
      await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
      await page.unrouteAll();
      await button(page, "Try again").click();
      await expect(rows(page)).toHaveCount(50);

      const failed = page.waitForResponse((response) => response.status() === 400, { timeout: 20_000 });
      await refuse();
      await failed;
      await page.waitForTimeout(300);
      await expect(rows(page)).toHaveCount(50);
    });
  });
});

test.describe("a file that fails", () => {
  test.use({ person: "distributor", requestsFail: true });
  test("says so, until the next try", async ({ page }) => {
    await page.goto("/sales/SO-0031/orders");
    await page.route("**/exports", (route) => route.abort());
    await button(page, "PDF").click();
    const warning = page.getByRole("alert").filter({ hasText: "could not be downloaded" });
    await expect(warning).toBeVisible();
    await page.unroute("**/exports");
    const file = page.waitForEvent("download");
    await button(page, "Excel").click();
    await expect(warning).toHaveCount(0);
    await file;
  });
});
