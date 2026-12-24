import { button, chooseFiveKg, control, expect, pay, test } from "./fixtures";

test("channel post to pickup code", async ({ page }) => {
  await page.goto("/demo/channel");
  await page
    .getByRole("article", { name: "Mixed vegetables" })
    .getByRole("link", { name: "Order from this sale" })
    .click();

  await button(page, "Continue with Telegram").click();
  await expect(page).toHaveURL(/\/sales\/SO-0024$/);
  await expect(button(page, "Choose goods")).toBeDisabled();
  await chooseFiveKg(page);
  await pay(page);

  await expect(page.getByText("Demo QR, do not pay")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^(10:00|9:\d\d)$/);
  await button(page, "Open banking app").click();

  await expect(page).toHaveURL(/\/orders\/0147$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible();
  await expect(page.getByText("Order 0147, 5 kg, 15,500 ៛")).toBeVisible();

  await control(page, "Mark ready for pickup");
  await expect(page.getByRole("main").getByText("Tomorrow, 14:00")).toBeVisible();
  await control(page, "Open bot");
  await expect(page.getByText("Dara, order 0147 from Mixed vegetables is ready at National Bank of Cambodia, Sen Sok.")).toBeVisible();
  await page.getByRole("link", { name: "Show pickup code" }).last().click();

  await expect(page).toHaveURL(/\/orders\/0147\/pickup$/);
  await expect(page.getByRole("heading", { name: "0147" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Pickup QR code" })).toBeVisible();

  await page.context().route("https://maps.app.goo.gl/**", (route) => route.fulfill({ body: "map" }));
  const popup = page.waitForEvent("popup");
  await button(page, "Open in maps").click();
  await expect(await popup).toHaveURL("https://maps.app.goo.gl/joWVpuWPZk8eP8n68");
});
