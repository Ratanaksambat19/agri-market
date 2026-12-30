import type { Page } from "@playwright/test";
import { expect, load, noAccess, people, test, title, type Person, type Scenario } from "./fixtures";

const YES = true;
const no = false;

// Every page, with who may open it, in the order of `people`. The task is the one that builds the screen.
type Row = [path: string, scenario: Scenario, task: string, ...open: boolean[]];
const ROUTES: Row[] = [
  //                                                 distr. +sen sok dropoff both viewer
  ["/sales", "day1", "STAFF-2", YES, YES, no, no, YES],
  ["/sales/new", "day1", "STAFF-3", YES, YES, no, no, no],
  ["/sales/SO-0033/edit/items", "day1", "STAFF-3", YES, YES, no, no, no],
  ["/sales/SO-0033/edit/details", "day1", "STAFF-4", YES, YES, no, no, no],
  ["/sales/SO-0033/edit/check", "day1", "STAFF-5", YES, YES, no, no, no],
  ["/sales/SO-0031", "day1", "STAFF-7", YES, YES, no, no, YES], // Open
  ["/sales/SO-0031/orders", "day1", "STAFF-10", YES, YES, no, no, YES],
  ["/items", "day1", "STAFF-12", YES, YES, no, no, YES],
  ["/items/new", "day1", "STAFF-13", YES, YES, no, no, no],
  ["/items/it_1", "day1", "STAFF-13", YES, YES, no, no, no],
  ["/account", "day1", "STAFF-21", YES, YES, YES, YES, YES],
  ["/sales/SO-0031", "day2", "STAFF-9", YES, YES, no, no, YES], // Closed
  ["/sales/SO-0027", "day2", "STAFF-9", YES, YES, no, no, YES], // Completed
  ["/sales/SO-0031/sorting", "day2", "STAFF-11", YES, YES, no, no, YES],
  ["/deliveries", "day2", "STAFF-14", YES, YES, YES, YES, YES],
  ["/deliveries/SO-0032", "day2", "STAFF-15", YES, YES, YES, YES, YES],
  ["/deliveries/SO-0031/sen_sok", "day2", "STAFF-16", YES, YES, YES, YES, YES], // Waiting for goods
  ["/deliveries/SO-0031/phnom_penh", "day2", "STAFF-16", YES, YES, no, YES, YES],
  ["/deliveries/SO-0032/sen_sok", "day2", "STAFF-17", no, YES, YES, YES, no], // Ready for pickup
  ["/deliveries/SO-0032/phnom_penh", "day2", "STAFF-17", no, no, no, YES, no],
  ["/deliveries/SO-0030/sen_sok", "day2", "STAFF-15", YES, YES, YES, YES, YES], // Finished
  ["/deliveries/SO-0032/sen_sok/finish", "day2", "STAFF-20", no, YES, YES, YES, no],
  ["/deliveries/SO-0032/phnom_penh/finish", "day2", "STAFF-20", no, no, no, YES, no],
  ["/handover/sen_sok/0147", "day2", "STAFF-19", no, YES, YES, YES, no],
  ["/handover/phnom_penh/0129", "day2", "STAFF-19", no, no, no, YES, no],
];
/** In the order of the scenarios, so each one is loaded once. */
const routesOf = (person: Person) => ROUTES.map(([path, scenario, task, ...open]) => ({ path, scenario, task, open: open[people.indexOf(person)] }));

const main = (page: Page) => page.getByRole("main");

/** Opens a page and waits for its data. True when it shows a screen, false for "You cannot open this page". */
async function opens(page: Page, path: string, task: string): Promise<boolean> {
  await page.goto(path);
  await expect(title(page), path).toBeVisible();
  await expect(page.getByText("Loading"), path).toHaveCount(0);
  if (await noAccess(page).isVisible()) return false;
  for (const problem of ["Something went wrong", "We cannot find"]) await expect(main(page), path).not.toContainText(problem);
  // A screen that is not built yet names its task, so the right one must be there.
  const [stub] = (await main(page).innerText()).match(/STAFF-\d+/) ?? [];
  if (stub) expect(stub, path).toBe(task);
  return true;
}

test.describe("every page opens, or says that it cannot", () => {
  for (const name of people) {
    test.describe(() => {
      test.use({ person: name });
      test(name, async ({ page }) => {
        test.setTimeout(90_000);
        const expected = routesOf(name);
        const result: typeof expected = [];
        let loaded: Scenario = "day1";
        for (const row of expected) {
          if (row.scenario !== loaded) await load(page, (loaded = row.scenario));
          result.push({ ...row, open: await opens(page, row.path, row.task) });
        }
        expect(result).toEqual(expected);
      });
    });
  }
});

// Words that start a button or link that changes something, and pages that only change something.
// "Add to home screen" only changes the phone.
const CHANGES = /^(add(?! to home screen)|arrived|cash|change|confirm|create|delete|edit|excel|finish|hand over|khqr|open and post|pdf|receive|save|scan|show in list|continue)/i;
const CHANGE_PAGES = /\/(new|edit|finish|handover)(\/|$)|^\/items\/./;

/** Every button and link on the page that changes something. */
const changes = (page: Page) =>
  page.locator("button, a[href]").evaluateAll(
    (all, [words, pages]) =>
      all
        .filter((one) => one.checkVisibility())
        .map((one) => ({ name: (one.getAttribute("aria-label") ?? one.textContent ?? "").trim(), href: one.getAttribute("href") ?? "" }))
        .filter(({ name, href }) => new RegExp(words, "i").test(name) || new RegExp(pages).test(href))
        .map(({ name }) => name),
    [CHANGES.source, CHANGE_PAGES.source],
  );

test.describe("someone who may only look", () => {
  test.use({ person: "viewer" });
  test("sees the tabs, but no button that changes anything", async ({ page }) => {
    test.setTimeout(60_000);
    const sent: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/v1/") && request.method() !== "GET") sent.push(`${request.method()} ${request.url()}`);
    });
    const found: Record<string, string[]> = {};
    let loaded: Scenario = "day1";
    for (const { path, scenario, task, open } of routesOf("viewer")) {
      if (!open) continue;
      if (scenario !== loaded) await load(page, (loaded = scenario));
      await opens(page, path, task);
      found[`${path} ${scenario}`] = await changes(page);
      if (path === "/sales") await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveCount(4);
    }
    expect(Object.keys(found).length).toBeGreaterThan(10);
    expect(Object.values(found).flat()).toEqual([]);
    expect(sent).toEqual([]);
  });
});

// Without this, the test above would also pass if it could not find any button.
test.describe("someone who may change things", () => {
  test.use({ person: "distributor-sen-sok" });
  test("sees those buttons on the same pages", async ({ page }) => {
    for (const path of ["/sales", "/sales/SO-0031", "/items", "/deliveries"]) {
      await page.goto(path);
      await expect.poll(() => changes(page), path).not.toEqual([]);
    }
  });
});
