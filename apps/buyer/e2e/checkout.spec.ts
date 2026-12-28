import { button, chooseFiveKg, expect, failNext, openSale, test } from "./fixtures";

// BUYER-5

test.fixme("BUYER-5: needs a point and a phone number, and keeps them", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  // Dara's profile fills these in, so take them out first.
  await page.getByLabel("Phone number").fill("12");
  await button(page, "Order 15,500 ៛").click();
  await expect(page.getByText("Enter a phone number with 8 to 15 digits.")).toBeVisible();
  await expect(page.getByLabel("Phone number")).toBeFocused();
  await page.getByLabel("National Bank of Cambodia (Phnom Penh branch)").check();
  await page.getByLabel("Phone number").fill("+855 12 345 678");

  await page.reload();
  await expect(page.getByLabel("National Bank of Cambodia (Phnom Penh branch)")).toBeChecked();
  await expect(page.getByLabel("Phone number")).toHaveValue("+855 12 345 678");
});

test.fixme("BUYER-5: an order empties the basket, and Back does not return to it", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  await page.getByLabel("National Bank of Cambodia, Sen Sok").check();
  await page.getByLabel("Phone number").fill("012 345 678");
  await button(page, "Order 15,500 ៛").click();
  await expect(page).toHaveURL(/\/orders\/\d{4}\?placed=1$/);
  await page.goBack();
  await expect(page).not.toHaveURL(/\/basket$/);
  await page.goto("/basket");
  await expect(page.getByText("Your basket is empty")).toBeVisible();
});

test.describe("when goods ran out", () => {
  test.use({ expectedProblem: /409/ });

  test.fixme("BUYER-5: shows what changed, and waits for another tap", async ({ page }) => {
    await openSale(page);
    await chooseFiveKg(page);
    let orders = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/buyer/orders")) orders++;
    });
    await failNext(page, 409, "BASKET_CHANGED", {
      changes: [{ reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0031", saleItemId: "si_1", wantedKg: 2, leftKg: 0 }],
    });
    await button(page, "Order 15,500 ៛").click();
    await expect(page.getByText("Morning glory is sold out, so we removed it.")).toBeVisible();
    await expect(button(page, "Order 9,500 ៛")).toBeEnabled();
    expect(orders).toBe(1);
    await button(page, "Order 9,500 ៛").click();
    await expect(page).toHaveURL(/\/orders\/\d{4}\?placed=1$/);
  });
});
