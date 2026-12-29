import type { Page } from "@playwright/test";
import { button, expect, failNext, names, noAccess, people, signInOnPage, signOut, slowDown, tabs, test, title, type Person } from "./fixtures";

// What every screen shares. Other tasks build the screens, so nothing here may depend on how one looks:
// check the address, the tabs and the data, not a title or a text that belongs to a screen.

const main = (page: Page) => page.getByRole("main");
/** The Account screen of this person is open. */
const showsAccount = (page: Page, person: Person) => expect(main(page)).toContainText(names[person]);
const tabNames = (page: Page) => tabs(page).getByRole("link").allTextContents();

/** How often the app asked for the person's access. */
function countGrants(page: Page) {
  const count = { value: 0 };
  page.on("request", (request) => {
    if (request.url().endsWith("/staff/me")) count.value++;
  });
  return count;
}

const TABS = {
  distributor: ["Sales", "Items", "Delivery", "Account"],
  "distributor-sen-sok": ["Sales", "Items", "Delivery", "Account"],
  "dropoff-sen-sok": ["Delivery", "Account"],
  "dropoff-both": ["Delivery", "Account"],
  viewer: ["Sales", "Items", "Delivery", "Account"],
};
const PATHS: Record<string, string> = { Sales: "/sales", Items: "/items", Delivery: "/deliveries", Account: "/account" };

for (const person of people) {
  test.describe(() => {
    test.use({ person });
    test(`${person} starts on the first of their own tabs`, async ({ page, baseURL }) => {
      await page.goto("/");
      const [home] = TABS[person];
      await expect(page).toHaveURL(`${baseURL}${PATHS[home]}`);
      expect(await tabNames(page)).toEqual(TABS[person]);
      for (const name of TABS[person]) {
        await tabs(page).getByRole("link", { name }).click();
        await expect(tabs(page).getByRole("link", { name })).toHaveAttribute("aria-current", "page");
        await expect(page).toHaveURL(`${baseURL}${PATHS[name]}`);
        await expect(title(page)).toBeVisible();
        await expect(noAccess(page)).toHaveCount(0);
      }
    });
  });
}

test.describe("signed out", () => {
  test("a link to a page goes to sign in, then back to that page", async ({ page, baseURL }) => {
    await page.goto("/sales/SO-0031/orders");
    await signInOnPage(page, "viewer");
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0031/orders`);
    await expect(title(page)).toBeVisible();
    await expect(noAccess(page)).toHaveCount(0);
  });

  test("a link cannot send people to another site", async ({ page, baseURL }) => {
    await page.goto("/sign-in?next=//evil.example");
    await signInOnPage(page, "viewer");
    await expect(page).toHaveURL(`${baseURL}/sales`);
  });

  test("the way back keeps what comes after the path", async ({ page, baseURL }) => {
    await page.goto("/items/new?return=/sales/new");
    await signInOnPage(page, "distributor");
    await expect(title(page)).toBeVisible();
    const { origin, pathname, searchParams } = new URL(page.url());
    expect([origin, pathname, searchParams.get("return")]).toEqual([baseURL, "/items/new", "/sales/new"]);
  });

  test("an address after the path still cannot send people to another site", async ({ page, baseURL }) => {
    await page.goto(`/sign-in?next=${encodeURIComponent("//evil.example/items?return=/sales")}`);
    await signInOnPage(page, "viewer");
    await expect(page).toHaveURL(`${baseURL}/sales`);
  });

  test("a page opens when the signal goes away while someone signs in", async ({ page, context, baseURL }) => {
    // Next.js loads the pages early, on its own time.
    const early = ["/items", "/account"].map((path) => page.waitForResponse((answer) => new URL(answer.url()).pathname === path));
    await page.goto("/sign-in?next=/items");
    await Promise.all(early);
    await page.waitForLoadState("networkidle");
    await context.setOffline(true);
    await signInOnPage(page, "viewer");
    await expect(page).toHaveURL(`${baseURL}/items`);
    // Nobody knows yet what this person may do, so there are no tabs. But it says why, and offers a way on.
    await expect(page.getByRole("status").filter({ hasText: "You are offline" })).toBeVisible();
    await expect(button(page, "Try again")).toBeVisible();
    await context.setOffline(false);
    await expect(main(page)).toContainText("Morning glory");
  });
});

test.describe("signing out", () => {
  test.use({ person: "distributor" });
  test("shows the next person nothing of the last one, and starts at their own home", async ({ page, baseURL }) => {
    await page.goto("/sales");
    await expect(main(page)).toContainText("SO-0031");
    await tabs(page).getByRole("link", { name: "Account" }).click();
    await showsAccount(page, "distributor");
    await signOut(page);
    // Next.js keeps earlier screens in the page, but hidden. Those must be gone too.
    expect(await page.content()).not.toContain("SO-0031");

    // Slow answers give an old name or tab time to show.
    await slowDown(page, 1000);
    const seen: string[] = [];
    await page.exposeFunction("seen", (text: string) => seen.push(text));
    await page.evaluate(() => {
      const look = () => (window as unknown as { seen: (text: string) => void }).seen(document.body.textContent ?? "");
      new MutationObserver(look).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    await signInOnPage(page, "dropoff-sen-sok");
    await expect(page).toHaveURL(`${baseURL}/deliveries`);
    expect(await tabNames(page)).toEqual(["Delivery", "Account"]);
    await tabs(page).getByRole("link", { name: "Account" }).click();
    await showsAccount(page, "dropoff-sen-sok");
    expect(seen.length).toBeGreaterThan(3);
    // The list of test people names everyone, so it does not count.
    const later = seen.filter((text) => !Object.values(names).every((name) => text.includes(name)));
    expect(later.length).toBeGreaterThan(0);
    expect(later.filter((text) => /Vichea|SO-0033|Items/.test(text))).toEqual([]);

    await page.reload();
    await showsAccount(page, "dropoff-sen-sok");
  });
});

test.describe("when a request fails", () => {
  test.use({ person: "distributor", requestsFail: true });

  test("401 in the middle of work goes to sign in, then back", async ({ page, baseURL }) => {
    await page.goto("/account");
    await showsAccount(page, "distributor");
    await failNext(page, 401, "NOT_SIGNED_IN");
    await tabs(page).getByRole("link", { name: "Items" }).click();
    await expect(page).toHaveURL(`${baseURL}/sign-in?next=%2Fitems`);
    await signInOnPage(page, "distributor");
    await expect(page).toHaveURL(`${baseURL}/items`);
    await expect(main(page)).toContainText("Morning glory");
  });

  test("403 loads the access again, once", async ({ page }) => {
    const grants = countGrants(page);
    await page.goto("/account");
    await showsAccount(page, "distributor");
    expect(grants.value).toBe(1);

    // The person may no longer see items: the API refuses, and the new grant says so too.
    await page.route("**/api/v1/staff/items*", (route) => route.fulfill({ status: 403, json: { code: "FORBIDDEN" } }));
    await page.route("**/api/v1/staff/me", async (route) => {
      const answer = await route.fetch();
      const me = await answer.json();
      delete me.permissions["ITEMS.VIEW"];
      await route.fulfill({ response: answer, json: me });
    });
    await tabs(page).getByRole("link", { name: "Items" }).click();
    await expect(noAccess(page)).toBeVisible();
    expect(await tabNames(page)).toEqual(["Sales", "Delivery", "Account"]);
    await page.waitForTimeout(1000);
    expect(grants.value).toBe(2);
  });

  test("403 on the access itself does not ask for ever", async ({ page }) => {
    const grants = countGrants(page);
    await page.route("**/api/v1/staff/**", (route) => route.fulfill({ status: 403, json: { code: "FORBIDDEN" } }));
    await page.goto("/sales");
    await expect(button(page, "Try again")).toBeVisible();
    await page.waitForTimeout(1000);
    expect(grants.value).toBe(1);
  });

  test("an account that is not set up can only try again or sign out", async ({ page }) => {
    const grants = countGrants(page);
    await page.goto("/sales");
    await expect(main(page)).toContainText("SO-0031");
    // It can also stop working in the middle of the day.
    await page.route("**/api/v1/staff/**", (route) => route.fulfill({ status: 403, json: { code: "ACCOUNT_NOT_SET_UP" } }));
    await page.getByRole("link", { name: /SO-0031/ }).click();
    await expect(page.getByRole("heading", { name: "Your account is not ready yet" })).toBeVisible();
    await page.waitForTimeout(1000);
    expect(grants.value).toBe(2);
    await expect(page.getByRole("navigation")).toHaveCount(0);

    await page.unrouteAll();
    await button(page, "Try again").click();
    // The page of the open sale. Everybody who may open it has the way to its orders.
    await expect(main(page).locator('a[href="/sales/SO-0031/orders"]')).toBeVisible();

    await page.route("**/api/v1/staff/me", (route) => route.fulfill({ status: 403, json: { code: "ACCOUNT_NOT_SET_UP" } }));
    await page.reload();
    const notReady = page.getByRole("heading", { name: "Your account is not ready yet" });
    await expect(notReady).toBeVisible();
    // The message stays while a slow server is asked again.
    await page.route("**/api/v1/staff/me", async (route) => {
      await new Promise((done) => setTimeout(done, 1500));
      await route.fulfill({ status: 403, json: { code: "ACCOUNT_NOT_SET_UP" } });
    });
    const again = page.waitForRequest("**/api/v1/staff/me");
    await button(page, "Try again").click();
    await again;
    await page.waitForTimeout(500);
    await expect(notReady).toBeVisible();
    await signOut(page);
  });

  test("a lost connection at the start can be tried again", async ({ page }) => {
    await page.route("**/api/v1/staff/me", (route) => route.abort());
    await page.goto("/items");
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible({ timeout: 10_000 });
    await page.unrouteAll();
    await button(page, "Try again").click();
    await expect(main(page)).toContainText("Morning glory");
  });
});

test.describe("addresses that do not exist", () => {
  test.use({ person: "viewer", requestsFail: true });
  test("say so, with a way back", async ({ page }) => {
    for (const [path, text, back] of [
      ["/sales/SO-9999", "We cannot find this sale", "/sales"],
      ["/deliveries/SO-9999/sen_sok", "We cannot find this delivery", "/deliveries"],
      ["/nothing/here", "We cannot find this page", "/"],
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: text })).toBeVisible();
      await expect(page.getByRole("main").getByRole("link")).toHaveAttribute("href", back);
    }
  });
});

test.describe("the look", () => {
  test.use({ person: "distributor", language: "km" });
  test("starts in Khmer, and stays phone-size on a wide screen", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 844 });
    await page.goto("/sales");
    await expect(page.locator("html")).toHaveAttribute("lang", "km");
    await expect(page.getByRole("navigation").getByRole("link", { name: "ការលក់" })).toBeVisible();
    const box = await page.getByRole("main").boundingBox();
    expect(box).toMatchObject({ x: 385, width: 430 });
  });

  test("cuts nothing off a Khmer title", async ({ page }) => {
    await page.goto("/deliveries/SO-0030");
    const header = page.locator("header").filter({ visible: true });
    const title = header.getByRole("heading", { level: 1 });
    await expect(title).toBeVisible();
    expect((await header.boundingBox())?.height).toBe(61);
    // Letters that hang far below the line, with signs above it, in the title and the line under it.
    const lines = header.locator("h1, p > span:first-child");
    await expect(lines).toHaveCount(2);
    for (const line of await lines.all()) {
      await line.evaluate((one) => (one.textContent = "កន្ត្រក ខ្ញុំ ជញ្ជូន ស្ត្រី"));
    }
    const shown = await header.screenshot();
    for (const line of await lines.all()) await line.evaluate((one) => (one.style.overflow = "visible"));
    expect(shown.equals(await header.screenshot()), "The same picture as when nothing is cut").toBe(true);
    expect((await header.boundingBox())?.height).toBe(61);
  });

  test("shows one shared component at a time in the gallery", async ({ page }) => {
    await page.goto("/dev/ui");
    await page.getByRole("link", { name: "ChoiceCard" }).click();
    await expect(title(page)).toHaveText("ChoiceCard");
    await expect(page.getByRole("radio").first()).toBeVisible();
  });
});
