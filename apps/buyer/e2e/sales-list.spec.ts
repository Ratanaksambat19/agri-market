import type { Page } from "@playwright/test";
import { button, choose, chooseFiveKg, expect, openSale, test } from "./fixtures";

// BUYER-2

const cards = (page: Page) => page.getByRole("main").getByRole("listitem");
const control = (page: Page, name: string, data: object) => page.context().request.post(`/__mock/${name}`, { data });

/** Puts goods in the basket without the screens that do it, because other tasks build those. */
const startWithBasket = (page: Page, basket: Record<string, Record<string, number>>) =>
  page.addInitScript((state) => localStorage.setItem("agri-basket-v3", JSON.stringify({ state, version: 0 })), basket);

test.describe("without sales", () => {
  test.use({ scenario: "empty" });

  test("says when new ones open", async ({ page }) => {
    await page.goto("/sales");
    await expect(page.getByRole("heading", { name: "No open sales now" })).toBeVisible();
  });
});

test("the basket button shows the number of products from all sales", async ({ page }) => {
  await page.goto("/sales");
  const basket = page.getByRole("link", { name: /^Open basket/ });
  await expect(page.getByRole("heading", { name: "Mixed vegetables" })).toBeVisible();
  await expect(basket).toHaveCount(0);

  await openSale(page);
  await chooseFiveKg(page);
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("link", { name: "Open basket, 5 kg" })).toHaveText("3");

  // The second sale of the sample basket. The first one is already in.
  await page.getByRole("link", { name: /Cucumber and pumpkin/ }).click();
  await choose(page, "Cucumber", 1);
  await choose(page, "Pumpkin", 2);
  await button(page, "Add to basket, 3 kg, 6,800 ៛").click();
  await expect(page).toHaveURL(/\/basket$/);
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("link", { name: "Open basket, 8 kg" })).toHaveText("5");
  await page.getByRole("link", { name: "Open basket, 8 kg" }).click();
  await expect(page).toHaveURL(/\/basket$/);
});

test("the phone's own back button goes from the basket to the list, not to the sale", async ({ page }) => {
  await page.goto("/sales");
  await page.getByRole("link", { name: /Mixed vegetables/ }).click();
  await chooseFiveKg(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/sales$/);
  await expect(page.getByRole("link", { name: "Open basket, 5 kg" })).toBeVisible();
});

test("a card shows what a buyer needs to choose a sale", async ({ page }) => {
  await page.goto("/sales");
  // The one that closes first comes first.
  await expect(cards(page).first()).toContainText("Mixed vegetables");
  await expect(cards(page).first()).toContainText("From Kampong Thom");
  await expect(cards(page).first()).toContainText("Closes 15:00");
  await expect(cards(page).first()).toContainText("3 h 20 min left");
  await expect(cards(page).first()).toContainText(/Pickup\d{2}\/\d{2}\/\d{4}/);
  await expect(cards(page).first()).toContainText("170 kg");
  await expect(cards(page).first().getByRole("img")).toHaveAccessibleName("Morning glory, Long beans, Cucumber, Eggplant, Pumpkin");
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByText("One basket can hold goods from many sales.")).toBeVisible();
});

test("a tap anywhere on a card opens the sale", async ({ page }) => {
  await page.goto("/sales");
  await cards(page).nth(1).tap({ position: { x: 40, y: 30 } });
  await expect(page).toHaveURL(/\/sales\/SO-0032$/);
});

test("the sale that closes first is on top, also when the server sends another order", async ({ page }) => {
  await page.route("**/api/v1/buyer/sales", async (route) => {
    const answer = await route.fetch();
    const { sales } = await answer.json();
    await route.fulfill({ response: answer, json: { sales: sales.toReversed() } });
  });
  await page.goto("/sales");
  await expect(cards(page).first()).toContainText("Closes 15:00");
  await expect(cards(page).last()).toContainText("Closes 16:00");
});

test("a sale that closes goes away at the next refresh", async ({ page }) => {
  await page.goto("/sales");
  await expect(cards(page)).toHaveCount(2);
  await control(page, "close-sale", { saleNumber: "SO-0031" });
  await expect(cards(page)).toHaveCount(1, { timeout: 15_000 });
  await expect(cards(page)).toContainText("Cucumber and pumpkin");
  await control(page, "close-sale", { saleNumber: "SO-0032" });
  await expect(page.getByRole("heading", { name: "No open sales now" })).toBeVisible({ timeout: 15_000 });
});

test.describe("on a weak signal", () => {
  test.use({ expectedProblem: /500/ });

  test("the sales stay on screen when a refresh fails", async ({ page }) => {
    await page.goto("/sales");
    await expect(cards(page)).toHaveCount(2);
    await page.route("**/api/v1/buyer/sales", (route) => route.fulfill({ status: 500 }));
    await page.waitForResponse((answer) => answer.url().endsWith("/buyer/sales") && answer.status() === 500, { timeout: 15_000 });
    await expect(cards(page)).toHaveCount(2);
  });
});

test.describe("with goods in the basket, on a small phone", () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test("the basket button never covers the last card", async ({ page }) => {
    await startWithBasket(page, { "SO-0031": { any: 2 } });
    await page.goto("/sales");
    const basket = page.getByRole("link", { name: "Open basket, 2 kg" });
    await expect(basket).toHaveText("1");
    await cards(page).last().waitFor();
    await page.getByRole("main").evaluate((main) => main.scrollTo(0, main.scrollHeight));
    const note = (await page.getByText("One basket can hold").boundingBox())!;
    expect(note.y + note.height).toBeLessThanOrEqual((await basket.boundingBox())!.y);
    const width = await page.evaluate(() => [...document.querySelectorAll("main")].map((main) => main.scrollWidth - main.clientWidth));
    expect(Math.max(...width)).toBe(0);
  });
});
