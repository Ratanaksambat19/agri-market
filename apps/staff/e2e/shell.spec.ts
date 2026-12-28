import type { Page } from "@playwright/test";
import { button, expect, failNext, noAccess, people, slowDown, tabs, test, title } from "./fixtures";

const signInPage = (page: Page) => expect(page).toHaveURL(/\/sign-in/);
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
const HOME = { Sales: "/sales", Delivery: "/deliveries" } as Record<string, string>;

for (const person of people) {
  test.describe(() => {
    test.use({ person });
    test(`${person} starts on the first of their own tabs`, async ({ page, baseURL }) => {
      await page.goto("/");
      const [home] = TABS[person];
      await expect(page).toHaveURL(`${baseURL}${HOME[home]}`);
      expect(await tabNames(page)).toEqual(TABS[person]);
      for (const name of TABS[person]) {
        await tabs(page).getByRole("link", { name }).click();
        await expect(tabs(page).getByRole("link", { name })).toHaveAttribute("aria-current", "page");
        await expect(title(page)).toHaveText(name);
      }
    });
  });
}

test.describe("signed out", () => {
  test("a link to a page goes to sign in, then back to that page", async ({ page, baseURL }) => {
    await page.goto("/sales/SO-0031/orders");
    await signInPage(page);
    await button(page, "(viewer)").click();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0031/orders`);
    await expect(title(page)).toHaveText("Orders");
  });

  test("a link cannot send people to another site", async ({ page, baseURL }) => {
    await page.goto("/sign-in?next=//evil.example");
    await button(page, "(viewer)").click();
    await expect(page).toHaveURL(`${baseURL}/sales`);
  });
});

test.describe("signing out", () => {
  test.use({ person: "distributor" });
  test("shows the next person nothing of the last one, and starts at their own home", async ({ page, baseURL }) => {
    await page.goto("/sales");
    await expect(page.getByText("SO-0031")).toBeVisible();
    await tabs(page).getByRole("link", { name: "Account" }).click();
    await expect(page.getByText("Vichea")).toBeVisible();
    await button(page, "Sign out").click();
    await expect(page).toHaveURL(`${baseURL}/sign-in`);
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
    await button(page, "(dropoff-sen-sok)").click();
    await expect(page).toHaveURL(`${baseURL}/deliveries`);
    expect(await tabNames(page)).toEqual(["Delivery", "Account"]);
    await tabs(page).getByRole("link", { name: "Account" }).click();
    await expect(page.getByText("Sophea,")).toBeVisible();
    expect(seen.length).toBeGreaterThan(3);
    // The list of test people names everyone, so it does not count.
    const later = seen.filter((text) => !text.includes("(viewer)"));
    expect(later.filter((text) => /Vichea|SO-0033|Items/.test(text))).toEqual([]);

    await page.reload();
    await expect(page.getByText("Sophea,")).toBeVisible();
  });
});

test.describe("when a request fails", () => {
  test.use({ person: "distributor", requestsFail: true });

  test("401 in the middle of work goes to sign in, then back", async ({ page, baseURL }) => {
    await page.goto("/account");
    await expect(page.getByText("Vichea")).toBeVisible();
    await failNext(page, 401, "NOT_SIGNED_IN");
    await tabs(page).getByRole("link", { name: "Items" }).click();
    await expect(page).toHaveURL(`${baseURL}/sign-in?next=%2Fitems`);
    await button(page, "(distributor)").click();
    await expect(page).toHaveURL(`${baseURL}/items`);
    await expect(page.getByText("Morning glory")).toBeVisible();
  });

  test("403 loads the access again, once", async ({ page }) => {
    const grants = countGrants(page);
    await page.goto("/account");
    await expect(page.getByText("Vichea")).toBeVisible();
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

  test("an account that is not set up can only try again or sign out", async ({ page, baseURL }) => {
    const grants = countGrants(page);
    await page.goto("/sales");
    await expect(page.getByText("SO-0031")).toBeVisible();
    // It can also stop working in the middle of the day.
    await page.route("**/api/v1/staff/**", (route) => route.fulfill({ status: 403, json: { code: "ACCOUNT_NOT_SET_UP" } }));
    await page.getByRole("link", { name: /SO-0031/ }).click();
    await expect(page.getByRole("heading", { name: "Your account is not ready yet" })).toBeVisible();
    await page.waitForTimeout(1000);
    expect(grants.value).toBe(2);
    await expect(page.getByRole("navigation")).toHaveCount(0);

    await page.unrouteAll();
    await button(page, "Try again").click();
    await expect(title(page)).toHaveText("Open sale");

    await page.route("**/api/v1/staff/me", (route) => route.fulfill({ status: 403, json: { code: "ACCOUNT_NOT_SET_UP" } }));
    await page.reload();
    await button(page, "Sign out").click();
    await expect(page).toHaveURL(`${baseURL}/sign-in`);
  });

  test("a lost connection at the start can be tried again", async ({ page }) => {
    await page.route("**/api/v1/staff/me", (route) => route.abort());
    await page.goto("/items");
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible({ timeout: 10_000 });
    await page.unrouteAll();
    await button(page, "Try again").click();
    await expect(page.getByText("Morning glory")).toBeVisible();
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
    await expect(title(page)).toHaveText("ការលក់");
    const box = await page.getByRole("main").boundingBox();
    expect(box).toMatchObject({ x: 385, width: 430 });
  });

  test("shows one shared component at a time in the gallery", async ({ page }) => {
    await page.goto("/dev/ui");
    await page.getByRole("link", { name: "ChoiceCard" }).click();
    await expect(title(page)).toHaveText("ChoiceCard");
    await expect(page.getByRole("radio").first()).toBeVisible();
  });
});
