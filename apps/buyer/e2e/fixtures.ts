import { test as base, expect, type Page } from "@playwright/test";
import type { ErrorCode } from "@agri/api";

/** Appendix C of the task list says what each one holds. */
export type Scenario = "day1" | "day1-closed" | "day2" | "day2-pickup" | "day2-finish" | "empty";

interface Options {
  scenario: Scenario;
  /** Dara has used the app before, so it signs in by itself. False starts on the welcome screen. */
  signedIn: boolean;
  /** The app starts in Khmer. Most tests read more easily in English. */
  language: "km" | "en";
  /** What telegram-web-app.js defines. Empty means a normal browser. */
  telegram: string;
  /** A console error this test causes on purpose, such as the browser's own line about a 404. */
  expectedProblem: RegExp | undefined;
}

/** Every test has its own data in the mock API, and fails on a console error, a hydration warning or a page error. */
export const test = base.extend<Options & { problems: string[]; mockSession: void }>({
  scenario: ["day1", { option: true }],
  signedIn: [true, { option: true }],
  language: ["en", { option: true }],
  telegram: ["", { option: true }],
  expectedProblem: [undefined, { option: true }],

  mockSession: [
    async ({ context, baseURL, scenario }, use) => {
      await context.addCookies([{ name: "mock-session", value: crypto.randomUUID(), url: baseURL! }]);
      const answer = await context.request.post("/__mock/reset", { data: { scenario } });
      expect(answer.ok(), "The mock API must be reachable at /__mock").toBe(true);
      await use();
    },
    { auto: true },
  ],

  problems: [
    async ({ page, telegram, language, signedIn, expectedProblem }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        const text = message.text();
        if (expectedProblem?.test(text)) return;
        if (message.type() === "error" || /hydrat/i.test(text)) problems.push(text);
      });
      page.on("pageerror", (error) => problems.push(error.message));
      await page.route("https://telegram.org/**", (route) =>
        route.fulfill({ contentType: "text/javascript", body: telegram }),
      );
      await page.addInitScript(
        ({ language, signedIn }) => {
          if (language === "en" && !localStorage.getItem("agri-locale")) localStorage.setItem("agri-locale", "en");
          if (signedIn) localStorage.setItem("agri-returning", "true");
        },
        { language, signedIn },
      );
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

/** Loads another scenario during a test. The app shows it after its next request. */
export async function loadScenario(page: Page, scenario: Scenario) {
  await page.context().request.post("/__mock/reset", { data: { scenario } });
}

/** Makes the next API request fail once. */
export async function failNext(page: Page, status: number, code?: ErrorCode, details?: unknown) {
  await page.context().request.post("/__mock/next", { data: { status, code, details } });
}

/** Signs in on the welcome screen. For tests with `signedIn: false`. */
export const signIn = (page: Page) => button(page, "Continue with Telegram").click();

export async function openSale(page: Page, number = "SO-0031") {
  await page.goto(`/sales/${number}`);
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
}

export async function choose(page: Page, product: string, kg: number) {
  for (let i = 0; i < kg; i++) await button(page, `Add 1 kg of ${product}`).click();
}

/** From the screen of SO-0031 to the basket, with 15,500 ៛ of goods. */
export async function chooseFiveKg(page: Page) {
  await choose(page, "Morning glory", 2);
  await choose(page, "Long beans", 1);
  await choose(page, "Cucumber", 2);
  await button(page, "Add to basket, 5 kg, 15,500 ៛").click();
  await expect(page).toHaveURL(/\/basket$/);
}

/** Order 0147 of Appendix C: goods from two sales, 8 kg and 22,300 ៛. */
export async function fillSampleBasket(page: Page) {
  await openSale(page);
  await chooseFiveKg(page);
  await page.getByRole("link", { name: "Back" }).click();
  await page.getByRole("link", { name: /Cucumber and pumpkin/ }).click();
  await expect(page).toHaveURL(/\/sales\/SO-0032$/);
  await choose(page, "Cucumber", 1);
  await choose(page, "Pumpkin", 2);
  await button(page, "Add to basket, 3 kg, 6,800 ៛").click();
  await expect(page).toHaveURL(/\/basket$/);
}

/** Opens the hidden panel the way a presenter does. */
export async function openPanel(page: Page) {
  await page.getByRole("heading", { level: 1 }).hover();
  await page.mouse.down();
  await expect(page.getByRole("dialog", { name: "Demo controls" })).toBeVisible();
  await page.mouse.up();
}

/**
 * A small stand-in for Telegram that records every call. The buyer refuses bot messages.
 * The mock API takes any data with a hash for Dara's.
 */
export const telegramApp = (platform: string) => `
      const calls = (window.calls = []);
      const log = (name) => (...args) => void calls.push([name, ...args.filter((a) => typeof a !== "function")].join(" "));
      window.Telegram = { WebApp: {
        platform: "${platform}",
        initData: "user=%7B%22id%22%3A1%7D&auth_date=1798434000&hash=abc123",
        initDataUnsafe: { start_param: "SO-0032" },
        isVersionAtLeast: () => true,
        ready: log("ready"), expand: log("expand"), requestFullscreen: log("fullscreen"),
        setHeaderColor: log("header"), setBackgroundColor: log("background"), setBottomBarColor: log("bottom"), disableVerticalSwipes: log("no swipes"),
        requestWriteAccess: (done) => done(false),
        BackButton: { show: log("back show"), hide: log("back hide"),
          onClick: (f) => { window.goBack = f; }, offClick: () => {} },
        SettingsButton: { show: log("menu show"), hide: log("menu hide"),
          onClick: (f) => { window.openMenu = f; }, offClick: () => {} },
        HapticFeedback: { impactOccurred: log("tap"), notificationOccurred: log("notify") },
      } };`;

interface TelegramWindow {
  calls: string[];
  goBack: () => void;
  openMenu: () => void;
}
/** Every call the app made to Telegram, in order. */
export const telegramCalls = (page: Page) => page.evaluate(() => (window as unknown as TelegramWindow).calls);
/** Presses a button that belongs to Telegram itself. */
export const pressInTelegram = (page: Page, name: "goBack" | "openMenu") =>
  page.evaluate((name) => (window as unknown as TelegramWindow)[name](), name);
