import type { Page } from "@playwright/test";
import { button, expect, test, title } from "./fixtures";

test.use({ person: "distributor" });

const main = (page: Page) => page.getByRole("main");
const control = (page: Page, path: string, data: object) => page.request.post(`/__mock/${path}`, { data });

/** What a screen reader gets for one drop-off point: its name, then the number. */
const point = (page: Page, name: RegExp) => main(page).getByText(name).locator("..");

test("shows the numbers of the sale", async ({ page, baseURL }) => {
  await page.goto("/sales/SO-0031");
  await expect(title(page)).toHaveText("Mixed vegetables");
  await expect(page.locator("header").getByText(/^SO-0031, \d\d\/\d\d\/\d{4} to \d\d\/\d\d\/\d{4}$/)).toBeVisible();
  await expect(main(page)).toContainText("130 kg of 300 kg");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "43");
  await expect(main(page)).toContainText("Today, 15:00");
  await expect(main(page)).toContainText("34buyers");
  await expect(main(page)).toContainText("399,000 ៛Total, paid on pickup");
  await expect(point(page, /Sen Sok/)).toContainText("19 buyers");
  await expect(point(page, /Phnom/)).toContainText("15 buyers");
  await expect(main(page)).toContainText("Posted on Telegram");
  await page.getByRole("link", { name: "See orders" }).click();
  await expect(page).toHaveURL(`${baseURL}/sales/SO-0031/orders`);
});

test("'Change time' opens the sheet", async ({ page }) => {
  await page.goto("/sales/SO-0031");
  await button(page, "Change time").click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("warns when the Telegram post did not go out", async ({ page }) => {
  await control(page, "fail-post", { saleNumber: "SO-0031" });
  await page.goto("/sales/SO-0031");
  await expect(page.getByText("The Telegram post did not go out. The system is trying again.")).toBeVisible();
  await expect(page.getByText("Posted on Telegram")).toHaveCount(0);
});

test("a sale without orders says so", async ({ page }) => {
  await page.route("**/api/v1/staff/sales/SO-0031", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), orderedKg: 0, buyerCount: 0, totalAmount: 0, points: [] } });
  });
  await page.goto("/sales/SO-0031");
  await expect(main(page)).toContainText("No orders yet");
  await expect(main(page)).toContainText("0 kg of 300 kg");
});

test("loads the sale again when the closing time passes, until it is closed", async ({ page }) => {
  // The app believes the time of the server, so here it is some seconds before closing.
  let shift: number | undefined;
  let closesAt = Infinity;
  const asked: number[] = [];
  await page.route("**/api/v1/staff/**", async (route) => {
    const response = await route.fetch();
    const time = Date.parse(response.headers()["x-server-time"]);
    if (route.request().url().endsWith("/sales/SO-0031")) {
      if (shift === undefined) {
        closesAt = Date.parse((await response.json()).closesAt);
        shift = closesAt - 4000 - time;
      }
      asked.push(time + shift);
    }
    const headers = { ...response.headers(), "x-server-time": new Date(time + (shift ?? 0)).toISOString() };
    await route.fulfill({ response, headers });
  });
  await page.goto("/sales/SO-0031");
  await expect(button(page, "Change time")).toBeVisible();

  // The server is still busy with closing the sale, so the screen stays and asks again.
  await expect(main(page)).toContainText("Closing now", { timeout: 8000 });
  await expect(button(page, "Change time")).toHaveCount(0);
  const late = () => asked.filter((time) => time >= closesAt).length;
  await expect.poll(late, { timeout: 8000 }).toBeGreaterThan(1);

  await control(page, "close-sale", { saleNumber: "SO-0031" });
  await expect(main(page)).not.toContainText("Closing now", { timeout: 5000 });
  await expect(page).toHaveURL(/\/sales\/SO-0031$/);
  // The closed screen does not go on asking every 3 seconds.
  const count = late();
  await page.waitForTimeout(4000);
  expect(late()).toBeLessThanOrEqual(count + 1);
});

test.describe("someone who may only look", () => {
  test.use({ person: "viewer" });
  test("sees the orders, but cannot change the time", async ({ page }) => {
    await page.goto("/sales/SO-0031");
    await expect(page.getByRole("link", { name: "See orders" })).toBeVisible();
    await expect(button(page, "Change time")).toHaveCount(0);
  });
});

test("lists the items of the sale with their price, and how much is ordered", async ({ page }) => {
  await page.goto("/sales/SO-0031");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Items" })).toBeVisible();
  await expect(main.getByText("Morning glory")).toBeVisible();
  await expect(main.getByText("3,000 ៛/kg")).toBeVisible();
  await expect(main.getByText("38 of 60 kg")).toBeVisible();
});
