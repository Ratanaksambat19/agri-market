import { test as base, expect, type Page } from "@playwright/test";

/** Every test fails on a console error, a hydration warning or a page error. */
export const test = base.extend<{ problems: string[]; telegram: string; language: "km" | "en" }>({
  // What telegram-web-app.js defines. Empty means a normal browser.
  telegram: ["", { option: true }],
  // The app starts in Khmer. Most tests read more easily in English.
  language: ["en", { option: true }],
  problems: [
    async ({ page, telegram, language }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error" || /hydrat/i.test(message.text())) problems.push(message.text());
      });
      page.on("pageerror", (error) => problems.push(error.message));
      await page.route("https://telegram.org/**", (route) =>
        route.fulfill({ contentType: "text/javascript", body: telegram }),
      );
      if (language === "en") {
        await page.addInitScript(() => {
          if (!localStorage.getItem("agri-locale")) localStorage.setItem("agri-locale", "en");
        });
      }
      // Under `next dev`, a badge covers the bottom buttons. Errors still reach the console check.
      await page.addInitScript(() =>
        document.addEventListener("DOMContentLoaded", () => {
          const style = document.createElement("style");
          style.textContent = "nextjs-portal { display: none }";
          document.head.append(style);
        }),
      );
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

export async function openSale(page: Page, number = "SO-0024") {
  await page.goto(`/?startapp=${number}`);
  await button(page, "Continue with Telegram").click();
  await expect(page).toHaveURL(new RegExp(`/sales/${number}$`));
}

export async function choose(page: Page, product: string, kg: number) {
  for (let i = 0; i < kg; i++) await button(page, `Add 1 kg of ${product}`).click();
}

export async function chooseFiveKg(page: Page) {
  await choose(page, "Morning glory", 2);
  await choose(page, "Long beans", 1);
  await choose(page, "Cucumber", 2);
  await button(page, "Add to basket, 5 kg, 15,500 ៛").click();
  await expect(page).toHaveURL(/\/basket$/);
}

export async function pay(page: Page) {
  await page.getByLabel("National Bank of Cambodia, Sen Sok").check();
  await page.getByLabel("Phone number").fill("012 345 678");
  await button(page, /^Pay /).click();
  await expect(page).toHaveURL(/\/orders\/0147\/pay$/);
}

/** Opens the hidden panel the way a presenter does. */
export async function openPanel(page: Page) {
  await page.getByRole("heading", { level: 1 }).hover();
  await page.mouse.down();
  await expect(page.getByRole("dialog", { name: "Demo controls" })).toBeVisible();
  await page.mouse.up();
}

export async function control(page: Page, name: string | RegExp) {
  await openPanel(page);
  await button(page, name).click();
}
