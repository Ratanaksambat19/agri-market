import type { Page } from "@playwright/test";
import { button, expect, failNext, test } from "./fixtures";

const main = (page: Page) => page.getByRole("main");
const search = (page: Page) => page.getByRole("searchbox", { name: "Search items" });
const rows = (page: Page) => main(page).getByRole("listitem");
const add = (page: Page) => main(page).getByRole("link", { name: "Add an item" });
/** How far the list is scrolled. */
const scrolled = (page: Page) => main(page).evaluate((area) => area.scrollTop);

const api = (page: Page, method: "POST" | "PATCH", path: string, data: object) =>
  page.request.fetch(`/api/v1/staff${path}`, { method, data, headers: { Authorization: "Bearer distributor" } });

test.use({ person: "distributor" });

test("shows the price and usual amount, with hidden items last", async ({ page }) => {
  // The newest item comes first, until it is hidden.
  await api(page, "PATCH", "/items/it_6", { hidden: true });
  await page.goto("/items");
  await expect(rows(page)).toHaveCount(6);
  await expect(rows(page).last()).toContainText("Tomato");
  await expect(rows(page).last()).toContainText("Hidden");
  await expect(main(page).getByText("Hidden")).toHaveCount(1);
  const glory = rows(page).filter({ hasText: "Morning glory" });
  await expect(glory).toContainText("3,000 ៛/kg");
  await expect(glory).toContainText("Usually 60 kg");
  await expect(glory.getByRole("link")).toHaveAttribute("href", "/items/it_1");
  await expect(add(page)).toHaveAttribute("href", "/items/new");
});

test("search finds both names and the code", async ({ page }) => {
  await page.goto("/items");
  for (const [text, name] of [["glory", "Morning glory"], ["ត្រកួន", "Morning glory"], ["veg-005", "Pumpkin"], ["LONG", "Long beans"]]) {
    await search(page).fill(text);
    await expect(rows(page), text).toHaveCount(1);
    await expect(rows(page), text).toContainText(name);
  }
  await search(page).fill("banana");
  await expect(page.getByRole("heading", { name: "No items match your search" })).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  await main(page).getByText("Clear search").click();
  await expect(rows(page)).toHaveCount(6);
});

test("going into an item and back keeps the search text and the place in the list", async ({ page, baseURL }) => {
  for (let number = 1; number <= 12; number++) {
    await api(page, "POST", "/items", { nameKm: `ស្ពៃ ${number}`, nameEn: `Cabbage ${number}`, pricePerKg: 1000, usualKg: 10 });
  }
  await page.goto("/items");
  await search(page).fill("cabbage");
  await expect(rows(page)).toHaveCount(12);
  // Near the end of the list, because the newest item is the first.
  const link = main(page).locator('a[href="/items/it_8"]');
  for (const goBack of [
    () => page.getByRole("link", { name: "Back" }).click(),
    () => page.goBack(),
  ]) {
    await link.scrollIntoViewIfNeeded();
    const place = await scrolled(page);
    expect(place).toBeGreaterThan(100);
    await link.click();
    await expect(page).toHaveURL(/\/items\/it_\d+$/);
    await expect(page.getByRole("link", { name: "Back" })).toBeVisible();
    await goBack();
    await expect(page).toHaveURL(`${baseURL}/items`);
    await expect(search(page)).toHaveValue("cabbage");
    await expect(rows(page)).toHaveCount(12);
    expect(Math.abs((await scrolled(page)) - place)).toBeLessThan(2);
  }
});

test.describe("without items", () => {
  test.use({ scenario: "empty" });
  test("offers to add one", async ({ page }) => {
    await page.goto("/items");
    await expect(page.getByRole("heading", { name: "No items yet" })).toBeVisible();
    await expect(add(page)).toHaveAttribute("href", "/items/new");
    await expect(search(page)).toHaveCount(0);
  });
});

test.describe("someone who may only look", () => {
  test.use({ person: "viewer" });
  test("sees plain rows without a link, and no way to add", async ({ page }) => {
    await page.goto("/items");
    await expect(rows(page)).toHaveCount(6);
    await expect(main(page).getByRole("link")).toHaveCount(0);
    // The arrow says that a row opens.
    await expect(rows(page).first().locator("svg.rotate-180")).toHaveCount(0);
  });
});

test.describe("when a request fails", () => {
  test.use({ requestsFail: true });
  test("the first load can be tried again, and a failed refresh keeps the list", async ({ page }) => {
    await page.route("**/staff/items*", (route) => route.fulfill({ status: 400, json: { code: "INVALID_INPUT" } }));
    await page.goto("/items");
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
    await page.unrouteAll();
    await button(page, "Try again").click();
    await expect(rows(page)).toHaveCount(6);

    await failNext(page, 400, "INVALID_INPUT");
    const refused = page.waitForResponse((answer) => answer.url().includes("/staff/items") && answer.status() === 400);
    // Coming back to the app loads the list again.
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));
    await refused;
    await expect(rows(page)).toHaveCount(6);
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toHaveCount(0);
  });
});
