import { button, choose, chooseFiveKg, expect, signIn, test } from "./fixtures";

test.use({ signedIn: false });

test("a new buyer opens a post, takes goods from two sales, and places one order", async ({ page }) => {
  await page.goto("/?startapp=SO-0031");
  await signIn(page);
  await expect(page).toHaveURL(/\/sales\/SO-0031$/);
  await chooseFiveKg(page);

  await page.getByRole("link", { name: "Add more goods" }).click();
  await page.getByRole("link", { name: /Cucumber and pumpkin/ }).click();
  await choose(page, "Cucumber", 1);
  await choose(page, "Pumpkin", 2);
  await button(page, "Add to basket, 3 kg, 6,800 ៛").click();

  await expect(page.getByText("Total 8 kg")).toBeVisible();
  await page.getByRole("radio", { name: /Sen Sok/ }).check({ force: true });
  await page.getByLabel("Phone number").fill("012 345 678");
  await button(page, "Order 22,300 ៛").click();
  await expect(page).toHaveURL(/\/orders\/[^/]+\?placed=1$/);

  // The basket is empty now, also on the screens of both sales.
  await page.goto("/basket");
  await expect(page.getByText("Your basket is empty")).toBeVisible();
  await page.goto("/sales/SO-0031");
  await expect(button(page, "Choose goods")).toBeDisabled();
});
