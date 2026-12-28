import { button, chooseFiveKg, expect, openSale, test } from "./fixtures";

// BUYER-9

test("the menu opens the profile, and back returns to the same screen", async ({ page }) => {
  await openSale(page);
  await button(page, "Menu").click();
  await page.getByRole("link", { name: "Profile Dara" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Dara" })).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/sales\/SO-0031$/);
});

test.fixme("BUYER-9: shows the Telegram username, saves the phone number and point, and checkout fills them in", async ({ page }) => {
  await page.goto("/profile");
  await expect(page.getByText("@dara")).toBeVisible();
  const phone = page.getByRole("textbox", { name: "Phone number" });
  await phone.fill("12");
  await page.getByRole("radio", { name: "National Bank of Cambodia (Phnom Penh branch)" }).check();
  await expect(page.getByText("Enter a phone number with 8 to 15 digits.")).toBeVisible();
  await phone.fill("012 345 678");
  await phone.blur();
  await page.reload();
  await expect(phone).toHaveValue("012 345 678");
  await openSale(page);
  await chooseFiveKg(page);
  await expect(page.getByRole("radio", { name: "National Bank of Cambodia (Phnom Penh branch)" })).toBeChecked();
  await expect(page.getByLabel("Phone number")).toHaveValue("012 345 678");
});
