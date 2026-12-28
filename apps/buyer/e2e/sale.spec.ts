import { button, choose, expect, fillSampleBasket, loadScenario, openSale, test } from "./fixtures";

// BUYER-3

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

test.fixme("BUYER-3: goods from a second sale keep the first sale's goods, and nothing asks about it", async ({ page }) => {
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

test.fixme("BUYER-3: a sale that closes on screen shows the other open sales", async ({ page }) => {
  await openSale(page);
  await loadScenario(page, "day1-closed");
  // The list of sales loads again every 10 seconds.
  await expect(page.getByRole("heading", { name: "This sale is closed" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/^Orders closed at 15:00\./)).toBeVisible();
});

test.fixme("BUYER-3: yesterday's sale is closed", async ({ page }) => {
  await page.goto("/sales/SO-0030");
  await expect(page.getByText(/Orders closed on .* at 15:00\. Other sales are still open\./)).toBeVisible();
  await expect(page.getByText("Cucumber and pumpkin")).toBeVisible();
});
