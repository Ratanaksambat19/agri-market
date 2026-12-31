import type { Page } from "@playwright/test";
import { button, choose, chooseFiveKg, expect, fillSampleBasket, loadScenario, openSale, test } from "./fixtures";

// BUYER-3

const control = (page: Page, name: string, data: object) => page.context().request.post(`/__mock/${name}`, { data });
const back = (page: Page) => page.getByRole("link", { name: "Back" }).click();
/** The kg of each product in the basket on the phone, for each sale. The basket screen belongs to other tasks. */
const stored = (page: Page) =>
  page.evaluate(() => {
    const { state } = JSON.parse(localStorage.getItem("agri-basket-v3") ?? '{"state":{}}') as { state: Record<string, object> };
    return Object.fromEntries(Object.entries(state).map(([sale, goods]) => [sale, Object.values(goods)]));
  });

test("quantity control opens, closes and stops at the kg left", async ({ page }) => {
  await openSale(page);
  const remove = button(page, "Remove 1 kg of Long beans");
  await expect(remove).toHaveCount(0);
  await choose(page, "Long beans", 1);
  await remove.click();
  await expect(remove).toHaveCount(0);
  await expect(button(page, "Add 1 kg of Long beans")).toBeFocused();
  await choose(page, "Long beans", 18);
  await expect(button(page, "Add 1 kg of Long beans")).toBeDisabled();
  await expect(button(page, "Add to basket, 18 kg, 81,000 ៛")).toBeEnabled();
});

test("goods from a second sale keep the first sale's goods, and nothing asks about it", async ({ page }) => {
  await fillSampleBasket(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Coming back shows what is in the basket for this sale.
  await page.goto("/sales/SO-0032");
  await expect(button(page, "Update basket")).toBeVisible();
  await expect(button(page, "Remove 1 kg of Pumpkin")).toBeVisible();
  await button(page, "Remove 1 kg of Cucumber").click();
  await button(page, "Remove 1 kg of Pumpkin").click();
  await button(page, "Remove 1 kg of Pumpkin").click();
  await button(page, "Remove from basket").click();
  await page.goto("/basket");
  await expect(button(page, "Order 15,500 ៛")).toBeVisible();
});

test("a sale that closes on screen shows the other open sales", async ({ page }) => {
  await openSale(page);
  await loadScenario(page, "day1-closed");
  // The list of sales loads again every 10 seconds.
  await expect(page.getByRole("heading", { name: "This sale is closed" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/^Orders closed at 15:00\./)).toBeVisible();
});

test("yesterday's sale is closed", async ({ page }) => {
  await page.goto("/sales/SO-0030");
  await expect(page.getByText(/Orders closed on .* at 15:00\. Other sales are still open\./)).toBeVisible();
  await expect(page.getByText("Cucumber and pumpkin")).toBeVisible();
});

test("choices stay when the buyer looks at another screen, and reach the basket only with the button", async ({ page }) => {
  await page.goto("/sales");
  const open = () => page.getByRole("link", { name: /Mixed vegetables/ }).click();
  await open();
  await choose(page, "Morning glory", 2);
  await back(page);
  await page.getByRole("link", { name: /Cucumber and pumpkin/ }).click();
  await choose(page, "Pumpkin", 1);
  await back(page);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Orders" }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Open sales" }).click();
  // The orders also show the names of their sales.
  await expect(page).toHaveURL(/\/sales$/);
  await open();
  await expect(button(page, "Add to basket, 2 kg, 6,000 ៛")).toBeVisible();
  // Another language draws all screens again.
  await button(page, "Menu").click();
  await page.getByRole("radio", { name: "ភាសាខ្មែរ" }).click();
  await expect(button(page, "ដាក់ក្នុងកន្ត្រក 2 គីឡូ 6,000 ៛")).toBeVisible();
  expect(await stored(page)).toEqual({});
  await button(page, "ដាក់ក្នុងកន្ត្រក 2 គីឡូ 6,000 ៛").click();
  await expect(page).toHaveURL(/\/basket$/);
  expect(await stored(page)).toEqual({ "SO-0031": [2] });
});

test("the basket of a sale can be changed and emptied without touching the other sale", async ({ page }) => {
  await fillSampleBasket(page);
  expect(await stored(page)).toEqual({ "SO-0031": [2, 1, 2], "SO-0032": [1, 2] });
  await openSale(page);
  await button(page, "Add 1 kg of Eggplant").click();
  await button(page, "Update basket, 6 kg, 19,000 ៛").click();
  await expect(page).toHaveURL(/\/basket$/);
  expect(await stored(page)).toEqual({ "SO-0031": [2, 1, 2, 1], "SO-0032": [1, 2] });

  await openSale(page, "SO-0032");
  await button(page, "Remove 1 kg of Cucumber").click();
  for (let i = 0; i < 2; i++) await button(page, "Remove 1 kg of Pumpkin").click();
  await button(page, "Remove from basket").click();
  await expect(page.getByText("Removed from basket")).toBeVisible();
  await expect(button(page, "Choose goods")).toBeDisabled();
  expect(await stored(page)).toEqual({ "SO-0031": [2, 1, 2, 1] });
});

test("a product that runs out on screen is taken out, and the rest stays", async ({ page }) => {
  await openSale(page);
  await choose(page, "Morning glory", 2);
  await choose(page, "Long beans", 1);
  await choose(page, "Cucumber", 2);
  // It takes the first one, Morning glory.
  await control(page, "sell-out", { saleNumber: "SO-0031" });
  await expect(page.getByText("Morning glory is sold out, so we took it out of your choice.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Sold out", { exact: true })).toBeVisible();
  await expect(button(page, "Add 1 kg of Morning glory")).toHaveCount(0);
  await button(page, "Add to basket, 3 kg, 9,500 ៛").click();
  await expect(page).toHaveURL(/\/basket$/);
  expect(await stored(page)).toEqual({ "SO-0031": [1, 2] });
  // In the basket everything is right now, so there is nothing to say any more.
  await openSale(page);
  await expect(button(page, "Update basket, 3 kg, 9,500 ៛")).toBeVisible();
  await expect(page.getByText(/took it out/)).toHaveCount(0);
});

test("a choice goes down to what is left, and the screen says so", async ({ page }) => {
  let left = 22;
  await page.route(/\/buyer\/sales\/SO-0031$/, async (route) => {
    const answer = await route.fetch();
    const sale = await answer.json();
    sale.items[0].leftKg = left;
    await route.fulfill({ response: answer, json: sale });
  });
  await openSale(page);
  await choose(page, "Morning glory", 5);
  await expect(button(page, "Add to basket, 5 kg, 15,000 ៛")).toBeVisible();
  left = 3;
  const said = page.getByText("Morning glory: only 3 kg left. We lowered your choice from 5 kg.");
  await expect(said).toBeVisible({ timeout: 15_000 });
  await expect(button(page, "Add to basket, 3 kg, 9,000 ៛")).toBeVisible();
  await expect(button(page, "Add 1 kg of Morning glory")).toBeDisabled();
  // The next tap starts from the new number.
  await button(page, "Remove 1 kg of Morning glory").click();
  await expect(button(page, "Add to basket, 2 kg, 6,000 ៛")).toBeVisible();
  await expect(said).toHaveCount(0);
});

test("a sale that closes while choosing says what happened to the goods", async ({ page }) => {
  await openSale(page, "SO-0032");
  await choose(page, "Pumpkin", 2);
  await button(page, /^Add to basket/).click();
  await expect(page).toHaveURL(/\/basket$/);
  await back(page);
  await page.getByRole("link", { name: /Mixed vegetables/ }).click();
  await choose(page, "Cucumber", 1);
  await control(page, "close-sale", { saleNumber: "SO-0031" });
  await expect(page.getByRole("heading", { name: "This sale is closed" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("The goods you chose here were not added to your basket.")).toBeVisible();
  await expect(page.getByText("The goods from other sales stay in your basket.")).toBeVisible();
  await expect(button(page, /basket/)).toHaveCount(0);
  expect(await stored(page)).toEqual({ "SO-0032": [2] });
  await page.getByRole("link", { name: "View goods, Cucumber and pumpkin" }).click();
  await expect(button(page, "Update basket, 2 kg, 4,200 ៛")).toBeVisible();
});

test("goods of a closed sale in the basket are named as not possible to order", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  await control(page, "close-sale", { saleNumber: "SO-0031" });
  await control(page, "close-sale", { saleNumber: "SO-0032" });
  await page.goto("/sales/SO-0031");
  await expect(page.getByText("No other sales are open now.")).toBeVisible();
  await expect(page.getByText("The goods from this sale in your basket can no longer be ordered.")).toBeVisible();
  await expect(page.getByText("The goods from other sales stay in your basket.")).toHaveCount(0);
  await page.getByRole("link", { name: "View order history" }).click();
  await expect(page).toHaveURL(/\/orders$/);
});

test.describe("on a small phone", () => {
  test.use({ viewport: { width: 360, height: 640 } });

  for (const number of ["SO-0031", "SO-0032"]) {
    test(`a price and its unit stay on one line, in ${number}`, async ({ page }) => {
      await openSale(page, number);
      const prices = page.getByRole("main").getByText(/៛\/kg$/);
      for (const price of await prices.all()) {
        expect((await price.boundingBox())!.height).toBe(22);
        expect(await price.evaluate((line) => line.scrollWidth - line.clientWidth)).toBe(0);
      }
    });
  }
});
