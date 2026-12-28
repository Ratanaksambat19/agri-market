import { expect, test } from "./fixtures";

// BUYER-8

test.describe("without orders", () => {
  test.use({ scenario: "empty" });

  test("says so", async ({ page }) => {
    await page.goto("/orders");
    await expect(page.getByRole("heading", { name: "No orders yet" })).toBeVisible();
  });
});

test.describe("on the second day", () => {
  test.use({ scenario: "day2" });

  test.fixme("BUYER-8: current orders are apart from past ones, with the names of all their sales", async ({ page }) => {
    await page.goto("/orders");
    const group = (name: string) => page.locator("section").filter({ has: page.getByRole("heading", { name }) });
    const current = group("Current").getByRole("link");
    await expect(current).toHaveCount(1);
    await expect(current).toContainText("Mixed vegetables");
    await expect(current).toContainText("Cucumber and pumpkin");
    await expect(group("Past").getByRole("link")).toHaveCount(3);
  });
});
