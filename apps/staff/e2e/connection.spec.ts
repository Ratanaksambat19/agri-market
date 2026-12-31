import type { Page } from "@playwright/test";
import { button, expect, slowDown, test, type Person, type Scenario } from "./fixtures";

// QA-4. More cases of each action are in arrive, handover, finish and draft-check.spec.ts.

const get = async (page: Page, path: string) =>
  (await page.request.get(path, { headers: { Authorization: "Bearer viewer" } })).json();
/** The messages of one kind that Dara got from the bot. */
const messages = async (page: Page, type: string) =>
  ((await get(page, "/__mock/bot?buyer=dara")) as { type: string }[]).filter((message) => message.type === type).length;
const inSheet = (page: Page, name: string) => page.getByRole("dialog").getByRole("button", { name });

interface Action {
  name: string;
  person: Person;
  scenario: Scenario;
  /** The end of the address that the button sends to. */
  sendsTo: string;
  /** Everything up to the last button. */
  prepare: (page: Page) => Promise<void>;
  /** The last button. It may get another name when it can be tried again. */
  press: (page: Page) => ReturnType<Page["getByRole"]>;
  /** When the sheet closes after a lost answer, this opens it again. */
  again?: (page: Page) => Promise<void>;
  done: RegExp;
  /** How often it happened on the server, whatever the app shows. */
  happened: (page: Page) => Promise<number>;
}

const ACTIONS: Action[] = [
  {
    name: "publish",
    person: "distributor",
    scenario: "day1",
    sendsTo: "/staff/sales/SO-0033/publish",
    prepare: async (page) => {
      await page.goto("/sales/SO-0033/edit/check");
      await button(page, "Open and post to Telegram").click();
    },
    press: (page) => inSheet(page, "Yes, open the sale"),
    again: (page) => button(page, "Open and post to Telegram").click(),
    done: /\/sales\/SO-0033$/,
    happened: async (page) => ((await get(page, "/__mock/channel")) as { number: string }[]).filter(({ number }) => number === "SO-0033").length,
  },
  {
    name: "arrive",
    person: "dropoff-sen-sok",
    scenario: "day2",
    sendsTo: "/staff/deliveries/SO-0031/sen_sok/arrive",
    prepare: async (page) => {
      await page.goto("/deliveries/SO-0031/sen_sok");
      await page.getByRole("textbox", { name: "Packs counted" }).fill("121");
      await page.getByRole("button", { name: "Arrived", exact: true }).click();
    },
    press: (page) => inSheet(page, "Arrived, send messages").or(inSheet(page, "Try again")),
    done: /\/deliveries\/SO-0031\/sen_sok$/,
    happened: (page) => messages(page, "ready"),
  },
  {
    name: "payment",
    person: "dropoff-sen-sok",
    scenario: "day2-pickup",
    sendsTo: "/staff/points/sen_sok/orders/0147/handover",
    prepare: async (page) => {
      await page.goto("/handover/sen_sok/0147");
      await page.getByRole("main").getByText("Cash", { exact: true }).click();
    },
    press: (page) => button(page, "Received cash and handed over").or(button(page, "Try again")),
    done: /\/deliveries\/SO-003[12]\/sen_sok$/,
    happened: (page) => messages(page, "paid"),
  },
  {
    name: "finish",
    person: "dropoff-sen-sok",
    scenario: "day2-finish",
    sendsTo: "/staff/deliveries/SO-0031/sen_sok/finish",
    prepare: async (page) => {
      await page.goto("/deliveries/SO-0031/sen_sok/finish");
      await button(page, "Finish pickup").click();
    },
    press: (page) => inSheet(page, "Yes, finish pickup"),
    done: /\/deliveries$/,
    happened: async (page) => ((await get(page, "/api/v1/staff/deliveries/SO-0031/sen_sok")).status === "finished" ? 1 : 0),
  },
];

for (const { name, person, scenario, sendsTo, prepare, press, again, done, happened } of ACTIONS) {
  test.describe(name, () => {
    test.use({ person, scenario });

    test(`${name}: with answers of 3 seconds it says that it is busy, and is sent once`, async ({ page }) => {
      let sent = 0;
      page.on("request", (request) => void (request.method() === "POST" && request.url().endsWith(sendsTo) && sent++));
      await prepare(page);
      const before = await happened(page);
      await expect(press(page)).toBeEnabled();
      await slowDown(page, 3000);
      // Two taps in the same moment, before the screen can change.
      await press(page).evaluate((one: HTMLElement) => (one.click(), one.click()));
      await expect(page.locator('[aria-busy="true"]').filter({ visible: true }).first()).toBeVisible({ timeout: 500 });
      await page.waitForTimeout(1000);
      for (const one of await press(page).all()) await one.click({ force: true, timeout: 500 }).catch(() => {});
      await slowDown(page, 0);
      await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
      await expect(page).toHaveURL(done, { timeout: 15_000 });
      expect(sent).toBe(1);
      expect((await happened(page)) - before).toBe(1);
    });

    test.describe(() => {
      test.use({ requestsFail: true });
      test(`${name}: saved, but the connection is cut before the answer. Trying again does not do it twice`, async ({ page }) => {
        await prepare(page);
        const before = await happened(page);
        await expect(press(page)).toBeEnabled();
        await page.route("**/api/v1/staff/**", async (route) => {
          if (route.request().method() === "POST" && route.request().url().endsWith(sendsTo)) await route.fetch();
          await route.abort();
        });
        await press(page).click();
        await expect(page.getByRole("alert").filter({ hasText: /did not get an answer|not saved yet/i }).first()).toBeVisible({ timeout: 15_000 });
        expect((await happened(page)) - before).toBe(1);
        await page.unrouteAll();
        await again?.(page);
        // The app may find out by itself first. Then there is nothing left to press.
        if (await press(page).isVisible()) await press(page).click({ timeout: 2000 }).catch(() => {});
        await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
        await expect(page).toHaveURL(done, { timeout: 15_000 });
        expect((await happened(page)) - before).toBe(1);
      });
    });
  });
}

test.describe("with answers of 3 seconds", () => {
  test.use({ person: "distributor-sen-sok", scenario: "day2" });
  test("each screen shows at once that it is loading, and then its data", async ({ page }) => {
    test.setTimeout(150_000);
    for (const path of ["/sales", "/sales/SO-0031", "/sales/SO-0031/orders", "/sales/SO-0031/sorting", "/items", "/deliveries", "/deliveries/SO-0032/sen_sok", "/handover/sen_sok/0147"]) {
      await slowDown(page, 3000);
      await page.goto(path, { waitUntil: "commit" });
      await expect(page.getByText("Loading").first(), path).toBeAttached({ timeout: 2000 });
      await slowDown(page, 0);
      await expect(page.getByText("Loading"), path).toHaveCount(0, { timeout: 15_000 });
      await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
      await expect(page.getByRole("alert").filter({ hasText: /\S/ }), path).toHaveCount(0);
    }
  });
});
