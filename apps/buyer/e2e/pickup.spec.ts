import { button, expect, test } from "./fixtures";

// BUYER-7

test.describe("partly ready", () => {
  test.use({ scenario: "day2" });

  test("shows the number, the code and what to pay for the goods that are ready", async ({ page }) => {
    await page.goto("/orders/0147");
    await page.getByRole("link", { name: "Show pickup code" }).click();
    await expect(page).toHaveURL(/\/orders\/0147\/pickup$/);
    await expect(page.getByRole("heading", { name: "0147", exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: "Pickup QR code" })).toBeVisible();
    await expect(page.getByText("6,800 ៛").filter({ visible: true })).toBeVisible();
  });

  test.fixme("BUYER-7: opens the map", async ({ page }) => {
    await page.goto("/orders/0147/pickup");
    await page.context().route("https://maps.app.goo.gl/**", (route) => route.fulfill({ body: "map" }));
    const popup = page.waitForEvent("popup");
    await button(page, "Open in maps").click();
    await expect(await popup).toHaveURL(/^https:\/\/maps\.app\.goo\.gl\//);
  });
});

test.describe("before the goods arrive", () => {
  test.use({ scenario: "day1-closed" });

  test("says that it is too early", async ({ page }) => {
    await page.goto("/orders/0147/pickup");
    await expect(page.getByRole("heading", { name: "Not ready for pickup yet" })).toBeVisible();
  });
});
