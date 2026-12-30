import type { Page } from "@playwright/test";
import { button, chooseFiveKg, choose, expect, openSale, telegramApp, test } from "./fixtures";

// BUYER-9

const phoneField = (page: Page) => page.getByRole("textbox", { name: "Phone number" });
const point = (page: Page, name: "Sen Sok" | "Wat Phnom") => page.getByRole("radio", { name: new RegExp(name) });
const language = (page: Page, name: "English" | "ភាសាខ្មែរ") => page.getByRole("radio", { name });
const saved = (page: Page, field: string) =>
  page.waitForResponse((answer) => answer.request().method() === "PATCH" && field in answer.request().postDataJSON() && answer.ok());
const breakSaving = (page: Page) =>
  page.route("**/api/v1/buyer/me", (route) => (route.request().method() === "PATCH" ? route.abort() : route.continue()));

/** The sample buyer has Khmer on the server, and only the phone has English. This saves English there too. */
async function saveEnglish(page: Page) {
  await button(page, "Menu").click();
  await language(page, "ភាសាខ្មែរ").click();
  await button(page, "ម៉ឺនុយ").click();
  const done = saved(page, "locale");
  await language(page, "English").click();
  await done;
}

test("the menu opens the profile, and back returns to the same screen", async ({ page }) => {
  await openSale(page);
  await button(page, "Menu").click();
  await page.getByRole("link", { name: "Profile Dara" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Dara" })).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/sales\/SO-0031$/);
});

test("BUYER-9: saves the phone number and point, and checkout fills them in", async ({ page }) => {
  await page.goto("/profile");
  await expect(page.getByText("From your Telegram account")).toBeVisible();
  const phone = phoneField(page);
  await expect(phone).toHaveValue("012 345 678");
  await phone.fill("12");
  let done = saved(page, "defaultPointId");
  await point(page, "Wat Phnom").check();
  await done;
  await expect(page.getByText("Enter a phone number with 8 to 15 digits")).toBeVisible();
  done = saved(page, "phone");
  await phone.fill("098 765 432");
  await phone.blur();
  await done;
  await expect(page.getByText("Enter a phone number with 8 to 15 digits")).toHaveCount(0);
  await page.reload();
  await expect(phone).toHaveValue("098 765 432");
  await openSale(page);
  await chooseFiveKg(page);
  await expect(point(page, "Wat Phnom")).toBeChecked();
  await expect(page.getByLabel("Phone number")).toHaveValue("098 765 432");
});

test("BUYER-9: a kept basket shows the new phone number, and the profile a change from the basket", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  const phone = page.getByLabel("Phone number").filter({ visible: true });
  await expect(phone).toHaveValue("012 345 678");
  await button(page, "Menu").click();
  await page.getByRole("link", { name: "Profile Dara" }).click();
  await expect(page).toHaveURL(/\/profile/);
  await phone.fill("098 765 432");
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/basket$/);
  await expect(phone).toHaveValue("098 765 432");
  await phone.fill("011 222 333");
  await phone.blur();
  await button(page, "Menu").click();
  await page.getByRole("link", { name: "Profile Dara" }).click();
  await expect(page).toHaveURL(/\/profile/);
  await expect(phone).toHaveValue("011 222 333");
});

test.describe("when saving fails", () => {
  test.use({ expectedProblem: /ERR_FAILED/ });

  test("BUYER-9: the old phone number and point come back, and the buyer is told", async ({ page }) => {
    await page.goto("/profile");
    await breakSaving(page);
    await expect(point(page, "Sen Sok")).toBeChecked();
    await phoneField(page).fill("098 765 432");
    await phoneField(page).blur();
    await expect(page.getByText("Your phone number was not saved. Check your signal, then try again.")).toBeVisible();
    await expect(phoneField(page)).toHaveValue("012 345 678");
    await point(page, "Wat Phnom").click();
    await expect(page.getByText("Your pickup location was not saved. Check your signal, then try again.")).toBeVisible();
    await expect(point(page, "Sen Sok")).toBeChecked();
  });

  test("BUYER-9: the old language comes back, and the buyer is told", async ({ page }) => {
    await page.goto("/sales");
    await saveEnglish(page);
    await breakSaving(page);
    await button(page, "Menu").click();
    await language(page, "ភាសាខ្មែរ").click();
    await expect(page.getByText("The language was not changed. Check your signal, then try again.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Open sales" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Open sales" })).toBeVisible();
  });
});

test("BUYER-9: the language is saved, and the basket and the choices stay", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  await openSale(page, "SO-0032");
  await choose(page, "Pumpkin", 2);
  await saveEnglish(page);
  await button(page, "Menu").click();
  const done = saved(page, "locale");
  await language(page, "ភាសាខ្មែរ").click();
  expect((await done).request().postDataJSON()).toEqual({ locale: "km" });
  await expect(page.getByRole("heading", { level: 1, name: "ត្រសក់ និងល្ពៅ" })).toBeVisible();
  await expect(button(page, "ដាក់ក្នុងកន្ត្រក 2 គីឡូ 4,200 ៛")).toBeEnabled();
  await page.goto("/basket");
  await expect(page.getByText("សរុប 5 គីឡូ")).toBeVisible();
});

test.describe("without messages", () => {
  /** Answers no first, and then yes. */
  const telegram = `${telegramApp("ios")} let asked = 0; window.Telegram.WebApp.requestWriteAccess = (done) => done(asked++ > 0);`;
  test.use({ telegram });

  test("BUYER-9: asks Telegram again, and the row goes only after a yes", async ({ page }) => {
    await page.route("**/api/v1/buyer/session", async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      await page.context().request.patch("/api/v1/buyer/me", {
        headers: { Authorization: `Bearer ${json.token}` },
        data: { canMessage: false },
      });
      await route.fulfill({ response, json: { ...json, buyer: { ...json.buyer, canMessage: false } } });
    });
    await page.goto("/profile");
    const row = button(page, /^Turn on messages/);
    await row.click();
    await expect(row).toBeEnabled();
    const done = saved(page, "canMessage");
    await row.click();
    await done;
    await expect(row).toHaveCount(0);
  });
});

test("BUYER-9: no row for messages while they are on", async ({ page }) => {
  await page.goto("/profile");
  await expect(phoneField(page)).toBeVisible();
  await expect(button(page, /^Turn on messages/)).toHaveCount(0);
});
