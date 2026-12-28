import { chooseFiveKg, expect, fillSampleBasket, openSale, test } from "./fixtures";

// BUYER-2

test.describe("without sales", () => {
  test.use({ scenario: "empty" });

  test("says when new ones open", async ({ page }) => {
    await page.goto("/sales");
    await expect(page.getByRole("heading", { name: "No open sales now" })).toBeVisible();
  });
});

test.fixme("BUYER-2: the basket button shows the number of products from all sales", async ({ page }) => {
  await page.goto("/sales");
  const basket = page.getByRole("link", { name: /^Open basket/ });
  await expect(page.getByRole("heading", { name: "Mixed vegetables" })).toBeVisible();
  await expect(basket).toHaveCount(0);

  await openSale(page);
  await chooseFiveKg(page);
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("link", { name: "Open basket, 5 kg" })).toHaveText("3");

  await fillSampleBasket(page);
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("link", { name: "Open basket, 8 kg" })).toHaveText("5");
});

test.fixme("BUYER-2: a card shows what a buyer needs to choose a sale", async ({ page }) => {
  await page.goto("/sales");
  const cards = page.getByRole("main").getByRole("listitem");
  // The one that closes first comes first.
  await expect(cards.first()).toContainText("Mixed vegetables");
  await expect(cards.first()).toContainText("From Kampong Thom");
  await expect(cards.first()).toContainText("Closes 15:00");
  await expect(cards.first()).toContainText("170 kg");
});
