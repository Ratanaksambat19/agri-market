import type { Locator, Page } from "@playwright/test";
import { button, expect, load, people, tabs, test, title, type Person, type Scenario } from "./fixtures";

const YES = true;
const no = false;

interface Row {
  action: string;
  /** Without these the button must be gone. */
  needs: string[];
  scenario: Scenario;
  path: string;
  /** The button, link or field of this action on that page. */
  find: (page: Page) => Locator;
  /** Who sees it, in the order of `people`. */
  seen: boolean[];
}

const link = (page: Page, name: string | RegExp) => page.getByRole("link", { name });
const tab = (name: string) => (page: Page) => tabs(page).getByRole("link", { name });

const row = (action: string, needs: string | string[], scenario: Scenario, path: string, find: Row["find"], ...seen: boolean[]): Row => ({
  action,
  needs: [needs].flat(),
  scenario,
  path,
  find,
  seen,
});

// Section 4.3 of the task list: all 19 actions, at the Sen Sok drop-off point, in the order of the scenarios.
const ACTIONS: Row[] = [
  //                                                                                                    distr. +sen sok dropoff both viewer
  row("items.view", "ITEMS.VIEW", "day1", "/account", tab("Items"), YES, YES, no, no, YES),
  row("items.create", "ITEMS.CREATE", "day1", "/items", (page) => link(page, "Add an item"), YES, YES, no, no, no),
  row("items.edit", "ITEMS.EDIT", "day1", "/items", (page) => link(page, /^Tomato/), YES, YES, no, no, no),
  row("items.uploadPhoto", ["ITEMS.CREATE", "ITEMS.EDIT"], "day1", "/items/it_1", (page) => page.getByLabel("Change photo"), YES, YES, no, no, no),
  row("sales.view", "SALES.VIEW", "day1", "/account", tab("Sales"), YES, YES, no, no, YES),
  row("sales.create", "SALES.CREATE", "day1", "/sales", (page) => link(page, "Create a sale"), YES, YES, no, no, no),
  row("sales.edit", "SALES.EDIT", "day1", "/sales/SO-0033/edit/items", (page) => button(page, /^Continue/), YES, YES, no, no, no),
  row("sales.delete", "SALES.EDIT", "day1", "/sales/SO-0033/edit/check", (page) => button(page, "Draft options"), YES, YES, no, no, no),
  row("sales.publish", "SALES.PUBLISH", "day1", "/sales/SO-0033/edit/check", (page) => button(page, "Open and post to Telegram"), YES, YES, no, no, no),
  row("sales.setClosing", "SALES.SET_CLOSING", "day1", "/sales/SO-0031", (page) => button(page, "Change time"), YES, YES, no, no, no),
  row("orders.view", "ORDERS.VIEW", "day1", "/sales/SO-0031", (page) => link(page, "See orders"), YES, YES, no, no, YES),
  row("orders.sort", "ORDERS.VIEW", "day2", "/sales/SO-0031", (page) => link(page, "Sort by buyer"), YES, YES, no, no, YES),
  row("orders.export", "ORDERS.EXPORT", "day2", "/sales/SO-0031", (page) => button(page, "Excel"), YES, YES, no, no, no),
  row("delivery.view", "DELIVERY.VIEW", "day2", "/account", tab("Delivery"), YES, YES, YES, YES, YES),
  row("delivery.arrive", "DELIVERY.ARRIVE", "day2", "/deliveries/SO-0031/sen_sok", (page) => button(page, "Arrived"), no, YES, YES, YES, no),
  row("pickup.list", "DELIVERY.HANDOVER", "day2", "/deliveries", (page) => link(page, "Continue handing over").first(), no, YES, YES, YES, no),
  row("pickup.scan", "DELIVERY.HANDOVER", "day2", "/deliveries", (page) => button(page, "Scan buyer code").first(), no, YES, YES, YES, no),
  row("pickup.handover", "DELIVERY.HANDOVER", "day2", "/handover/sen_sok/0147", (page) => page.getByRole("radio", { name: "Cash" }), no, YES, YES, YES, no),
  row("pickup.finish", "DELIVERY.HANDOVER", "day2", "/deliveries/SO-0032/sen_sok", (page) => page.getByRole("link", { name: "Finish pickup" }).or(button(page, "Finish pickup")), no, YES, YES, YES, no),
];

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(title(page), path).toBeVisible();
  await expect(page.getByText("Loading"), path).toHaveCount(0);
}

test("the table has all 19 actions, each allowed for someone and refused for someone", () => {
  expect(new Set(ACTIONS.map(({ action }) => action)).size).toBe(19);
  // Everyone may see deliveries, so that one is only refused by the test that takes permissions away.
  expect(ACTIONS.filter(({ seen }) => seen.every(Boolean)).map(({ action }) => action)).toEqual(["delivery.view"]);
  for (const { action, seen } of ACTIONS) expect(seen.some(Boolean), action).toBe(true);
});

for (const name of people) {
  test.describe(() => {
    test.use({ person: name });
    test(`${name} sees only the buttons that are allowed`, async ({ page }) => {
      test.setTimeout(90_000);
      let loaded: Scenario = "day1";
      for (const { action, scenario, path, find, seen } of ACTIONS) {
        if (scenario !== loaded) await load(page, (loaded = scenario));
        await open(page, path);
        if (seen[people.indexOf(name as Person)]) await expect(find(page), action).toBeVisible();
        else await expect(find(page), action).toHaveCount(0);
      }
    });
  });
}

test.describe("someone who may do everything", () => {
  test.use({ person: "distributor-sen-sok" });
  test("loses the button when the permission is taken away", async ({ page }) => {
    test.setTimeout(120_000);
    let without: string[] = [];
    await page.route("**/api/v1/staff/me", async (route) => {
      const answer = await route.fetch();
      const me = await answer.json();
      const permissions = Object.fromEntries(Object.entries(me.permissions).filter(([permission]) => !without.includes(permission)));
      await route.fulfill({ response: answer, json: { ...me, permissions } });
    });
    let loaded: Scenario = "day1";
    for (const { action, needs, scenario, path, find } of ACTIONS) {
      if (scenario !== loaded) await load(page, (loaded = scenario));
      without = [];
      await open(page, path);
      await expect(find(page), `${action}, allowed`).toBeVisible();
      without = needs;
      await open(page, path);
      await expect(find(page), `${action}, refused`).toHaveCount(0);
    }
  });
});
