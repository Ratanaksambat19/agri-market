import type { Page } from "@playwright/test";
import type { BuyerSale } from "@agri/api";
import { button, chooseFiveKg, expect, fillSampleBasket, openSale, test } from "./fixtures";

// BUYER-4

/** Opens the basket with these goods, without the screens where they are chosen. */
async function openBasket(page: Page, goods: Record<string, Record<string, number>>) {
  await page.addInitScript((goods) => {
    if (!localStorage.getItem("agri-basket-v3")) localStorage.setItem("agri-basket-v3", JSON.stringify({ state: goods, version: 0 }));
  }, goods);
  await page.goto("/basket");
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
}
const SAMPLE = { "SO-0031": { si_1: 2, si_2: 1, si_3: 2 }, "SO-0032": { si_7: 1, si_8: 2 } };

const card = (page: Page, sale: string) => page.locator("fieldset > div").filter({ has: page.getByRole("heading", { name: sale }) });

/** Changes what the server says about a sale. */
async function changeSale(page: Page, number: string, change: (sale: BuyerSale) => void) {
  await page.route(`**/api/v1/buyer/sales/${number}`, async (route) => {
    const response = await route.fetch();
    const sale = (await response.json()) as BuyerSale;
    change(sale);
    await route.fulfill({ response, json: sale });
  });
}

test("BUYER-4: one card for each sale, then the total for everything", async ({ page }) => {
  await fillSampleBasket(page);
  await expect(page.getByRole("heading", { name: "Mixed vegetables" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cucumber and pumpkin" })).toBeVisible();
  await expect(page.getByRole("main").getByText("8 kg")).toBeVisible();
  await expect(page.getByRole("main").getByText("22,300 ៛")).toBeVisible();
  await expect(page.getByText("From 2 sales")).toBeVisible();
  await expect(card(page, "Mixed vegetables").getByText("Closes 15:00")).toBeVisible();
  await expect(card(page, "Mixed vegetables").getByText(/^From Kampong Thom, pickup \d\d\/\d\d\/\d{4}$/)).toBeVisible();
});

test("BUYER-4: rows change the quantity and remove goods", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  const add = button(page, "Add 1 kg of Cucumber");
  await expect(add).toHaveCount(0);
  await button(page, "Change quantity, Cucumber, 2 kg").click();
  await add.click();
  await expect(button(page, "Order 18,000 ៛")).toBeVisible();
  // Opening another row closes this one.
  await button(page, "Change quantity, Morning glory, 2 kg").click();
  await expect(add).toHaveCount(0);
  await button(page, "Remove 1 kg of Morning glory").click();
  await button(page, "Remove 1 kg of Morning glory").click();
  // The last kg asks first.
  await expect(page.getByRole("dialog", { name: "Remove Morning glory?" })).toBeVisible();
  await button(page, "Keep it").click();
  await expect(button(page, "Order 15,000 ៛")).toBeVisible();
  await button(page, "Change quantity, Morning glory, 1 kg").click();
  await button(page, "Remove 1 kg of Morning glory").click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(button(page, "Order 12,000 ៛")).toBeVisible();
  await button(page, "Change quantity, Long beans, 1 kg").click();
  await button(page, "Remove 1 kg of Long beans").click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await button(page, "Change quantity, Cucumber, 3 kg").click();
  for (let i = 0; i < 3; i++) await button(page, "Remove 1 kg of Cucumber").click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("Your basket is empty")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "See open sales" }).click();
  await expect(page).toHaveURL(/\/sales$/);
});

test("BUYER-4: the same product in two sales is two rows, and one opens at a time", async ({ page }) => {
  await openBasket(page, { "SO-0031": { si_3: 2 }, "SO-0032": { si_7: 1 } });
  const first = card(page, "Mixed vegetables");
  const second = card(page, "Cucumber and pumpkin");
  await first.getByRole("button", { name: "Change quantity, Cucumber, 2 kg" }).click();
  await second.getByRole("button", { name: "Change quantity, Cucumber, 1 kg" }).click();
  await expect(first.getByRole("button", { name: "Add 1 kg of Cucumber" })).toHaveCount(0);
  await second.getByRole("button", { name: "Add 1 kg of Cucumber" }).click();
  await expect(first.getByText("5,000 ៛")).toBeVisible();
  await expect(second.getByText("5,200 ៛")).toBeVisible();
  // A tap somewhere else closes it.
  await page.getByRole("heading", { name: "Mixed vegetables" }).click();
  await expect(second.getByRole("button", { name: "Add 1 kg of Cucumber" })).toHaveCount(0);
});

test("BUYER-4: nobody can choose more than is left, and the basket says what it lowered", async ({ page }) => {
  await changeSale(page, "SO-0032", ({ items }) => {
    items[0].leftKg = 1;
    items[1].leftKg = 3;
  });
  await openBasket(page, { "SO-0032": { si_7: 2, si_8: 2 } });
  const notice = page.getByRole("alert").filter({ hasText: "Your basket has changed" });
  await expect(notice).toContainText("Cucumber from “Cucumber and pumpkin”: only 1 kg left. We lowered your choice from 2 kg.");
  await expect(page.getByText("Total 3 kg")).toBeVisible();
  await expect(button(page, "Order 6,800 ៛")).toBeVisible();
  await button(page, "Change quantity, Pumpkin, 2 kg").click();
  await button(page, "Add 1 kg of Pumpkin").click();
  await expect(button(page, "Add 1 kg of Pumpkin")).toBeDisabled();
  await expect(page.getByText("Only 3 kg left", { exact: true })).toBeVisible();
});

test("BUYER-4: sold out while the basket is open: it goes, and the buyer sees why", async ({ page }) => {
  await openBasket(page, { "SO-0031": { si_1: 2, si_3: 2 } });
  await expect(button(page, "Order 11,000 ៛")).toBeVisible();
  await page.getByRole("main").evaluate((main) => main.scrollTo(0, 9999));
  await page.context().request.post("/__mock/sell-out", { data: { saleNumber: "SO-0031", saleItemId: "si_1" } });
  const notice = page.getByText("Morning glory from “Mixed vegetables” is sold out, so we took it out of your basket.");
  await expect(notice).toBeInViewport({ timeout: 40_000 });
  await expect(page.getByText("Some goods ran out")).toBeVisible();
  await expect(button(page, /Change quantity, Morning glory/)).toHaveCount(0);
  await expect(button(page, "Order 5,000 ៛")).toBeVisible();
  // It was read, so the next visit starts clean.
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/sales$/);
  await page.getByRole("link", { name: /^Open basket/ }).click();
  await expect(button(page, "Order 5,000 ៛")).toBeVisible();
  await expect(notice).toBeHidden();
});

test("BUYER-4: when everything is sold out, the empty basket says why", async ({ page }) => {
  await changeSale(page, "SO-0032", ({ items }) => items.forEach((item) => (item.leftKg = 0)));
  await page.addInitScript(() => localStorage.setItem("agri-basket-v3", JSON.stringify({ state: { "SO-0032": { si_8: 2 } }, version: 0 })));
  await page.goto("/basket");
  await expect(page.getByText("Pumpkin from “Cucumber and pumpkin” is sold out, so we took it out of your basket.")).toBeVisible();
  await expect(page.getByText("Your basket is empty")).toBeVisible();
});

test("BUYER-4: a sale whose closing time has passed is marked closed and not in the total", async ({ page }) => {
  // The server still says that it is open, as it does until the next answer.
  await changeSale(page, "SO-0031", (sale) => {
    sale.closesAt = new Date(Date.parse(sale.closesAt) - 24 * 60 * 60_000).toISOString();
  });
  await openBasket(page, SAMPLE);
  const closed = card(page, "Mixed vegetables");
  await expect(closed.getByText("Closed", { exact: true })).toBeVisible();
  await expect(page.getByText("The goods from “Mixed vegetables” can no longer be ordered.")).toBeVisible();
  await expect(page.getByText("The goods from other sales stay in your basket.")).toBeVisible();
  await expect(closed.getByRole("button", { name: /Change quantity/ })).toHaveCount(0);
  await expect(page.getByText("Total 3 kg")).toBeVisible();
  await expect(button(page, "Order 6,800 ៛")).toBeVisible();
  await button(page, "Remove these goods").click();
  await expect(closed).toHaveCount(0);
  await expect(page.getByRole("banner").getByText("Cucumber and pumpkin")).toBeVisible();
});
