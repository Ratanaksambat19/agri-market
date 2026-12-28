import { button, chooseFiveKg, expect, fillSampleBasket, openSale, test } from "./fixtures";

// BUYER-4

test.fixme("BUYER-4: one card for each sale, then the total for everything", async ({ page }) => {
  await fillSampleBasket(page);
  await expect(page.getByRole("heading", { name: "Mixed vegetables" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cucumber and pumpkin" })).toBeVisible();
  await expect(page.getByRole("main").getByText("8 kg")).toBeVisible();
  await expect(page.getByRole("main").getByText("22,300 ៛")).toBeVisible();
});

test.fixme("BUYER-4: rows change the quantity and remove goods", async ({ page }) => {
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
});
