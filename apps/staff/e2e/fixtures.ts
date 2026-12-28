import { randomUUID } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";

/** The test people of the mock API. See apps/mock-api/README.md. */
export const people = ["distributor", "distributor-sen-sok", "dropoff-sen-sok", "dropoff-both", "viewer"] as const;
export type Person = (typeof people)[number];
export type Scenario = "day1" | "day1-closed" | "day2" | "day2-pickup" | "day2-finish" | "empty";

interface Options {
  /** Who is signed in when the test starts. Null starts signed out. */
  person: Person | null;
  scenario: Scenario;
  /** The app starts in Khmer. Most tests read more easily in English. */
  language: "km" | "en";
  /** Set it in a test that makes requests fail, because the browser reports each one as a console error. */
  requestsFail: boolean;
}

/**
 * Set the options with test.use({ person: "viewer", scenario: "day2" }).
 * Every test has its own mock-session, so tests can run together, and fails on a console error,
 * a hydration warning or a page error.
 */
export const test = base.extend<Options & { problems: string[] }>({
  person: [null, { option: true }],
  scenario: ["day1", { option: true }],
  language: ["en", { option: true }],
  requestsFail: [false, { option: true }],
  problems: [
    async ({ page, baseURL, person, scenario, language, requestsFail }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        if (requestsFail && message.text().startsWith("Failed to load resource")) return;
        if (message.type() === "error" || /hydrat/i.test(message.text())) problems.push(message.text());
      });
      page.on("pageerror", (error) => problems.push(error.message));
      await page.context().addCookies([{ name: "mock-session", value: randomUUID(), url: baseURL }]);
      if (scenario !== "day1") await load(page, scenario);
      if (language === "en") {
        await page.addInitScript(() => {
          if (!localStorage.getItem("agri-locale")) localStorage.setItem("agri-locale", "en");
        });
      }
      if (person) await signInAs(page, person);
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
export const title = (page: Page) => page.getByRole("heading", { level: 1 });
export const tabs = (page: Page) => page.getByRole("navigation", { name: "Main" });
export const noAccess = (page: Page) => page.getByRole("heading", { name: "You cannot open this page" });

/** Signs in from the next page that opens. It counts once, so the test can still sign out. */
export async function signInAs(page: Page, person: Person) {
  await page.addInitScript(
    ([person, once]) => {
      if (sessionStorage.getItem(once)) return;
      sessionStorage.setItem(once, "done");
      sessionStorage.setItem("agri-staff-person", person);
    },
    [person, `test-sign-in-${randomUUID()}`],
  );
}

async function control(page: Page, path: string, data: object) {
  const answer = await page.request.post(`/__mock/${path}`, { data });
  expect(answer.ok(), `/__mock/${path}`).toBe(true);
}

/** Starts again with this sample data. */
export const load = (page: Page, scenario: Scenario) => control(page, "reset", { scenario });
/** The next API request fails once. Without a code it looks like a broken server. */
export const failNext = (page: Page, status: number, code?: string, details?: unknown) =>
  control(page, "next", { status, code, details });
/** Slows every answer. 0 turns it off. */
export const slowDown = (page: Page, ms: number) => control(page, "delay", { ms });
