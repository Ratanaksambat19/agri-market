import { button, expect, openPanel, signIn, test } from "./fixtures";

// BUYER-10

test("?demo=1 opens the panel", async ({ page }) => {
  await page.goto("/sales?demo=1");
  await expect(page.getByRole("dialog", { name: "Demo controls" })).toBeVisible();
});

test.describe("the first time", () => {
  test.use({ signedIn: false });

  test.fixme("BUYER-10: a post in the channel opens its sale", async ({ page }) => {
    await page.goto("/demo/channel");
    await page
      .getByRole("article", { name: "Mixed vegetables" })
      .getByRole("link", { name: "Order from this sale" })
      .click();
    await signIn(page);
    await expect(page).toHaveURL(/\/sales\/SO-0031$/);
  });
});

test.describe("on the second day", () => {
  test.use({ scenario: "day2" });

  test.fixme("BUYER-10: the Ready message leads to the pickup code", async ({ page }) => {
    await page.goto("/demo/bot");
    await expect(page.getByRole("heading", { name: "Ready for pickup" })).toBeVisible();
    await page.getByRole("link", { name: "Show pickup code" }).last().click();
    await expect(page).toHaveURL(/\/orders\/0147\/pickup$/);
  });
});

test.fixme("BUYER-10: the panel closes a sale, and resets everything", async ({ page }) => {
  await page.goto("/sales/SO-0031");
  await openPanel(page);
  await button(page, "Close this sale (SO-0031)").click();
  await expect(page.getByRole("heading", { name: "This sale is closed" })).toBeVisible();
  await openPanel(page);
  await button(page, "Reset demo").click();
  await page.goto("/sales/SO-0031");
  await expect(button(page, "Add 1 kg of Pumpkin")).toBeVisible();
});
