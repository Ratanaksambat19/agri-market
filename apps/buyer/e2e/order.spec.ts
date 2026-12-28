import { button, expect, test } from "./fixtures";

// BUYER-6

test.fixme("BUYER-6: after ordering it says so, with a close button instead of back", async ({ page }) => {
  await page.goto("/orders/0072?placed=1");
  await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();
  await page.getByRole("link", { name: "Close" }).click();
  await expect(page).toHaveURL(/\/sales$/);
});

test.describe("partly ready", () => {
  test.use({ scenario: "day2" });

  test.fixme("BUYER-6: shows what is ready now, with the sales apart", async ({ page }) => {
    await page.goto("/orders/0147");
    await expect(page.getByRole("heading", { name: "Order 0147" })).toBeVisible();
    await expect(page.getByText("Ready now: 3 kg, 6,800 ៛")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mixed vegetables" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cucumber and pumpkin" })).toBeVisible();
    // Buyers cannot cancel.
    await expect(button(page, /cancel/i)).toHaveCount(0);
  });
});

test.describe("not ready", () => {
  test.use({ scenario: "day1-closed" });

  test("has no pickup code yet", async ({ page }) => {
    await page.goto("/orders/0147");
    await expect(page.getByRole("heading", { name: "Order 0147" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Show pickup code" })).toHaveCount(0);
  });
});
