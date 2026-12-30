import type { Page } from "@playwright/test";
import { button, expect, slowDown, test, title } from "./fixtures";

const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const section = (page: Page, name: RegExp) => main(page).locator("section").filter({ has: page.getByRole("heading", { level: 2, name }) });
const scan = (page: Page) => main(page).getByRole("button", { name: "Scan buyer code" });
const link = (page: Page, href: string) => main(page).locator(`a[href="${href}"]`);
const hrefs = (page: Page) => main(page).getByRole("link").evaluateAll((all) => all.map((one) => one.getAttribute("href")));

test.use({ scenario: "day2" });

test.describe("a distributor without a point", () => {
  test.use({ person: "distributor" });

  test("sees only the progress, with one card for each sale", async ({ page, baseURL }) => {
    await page.goto("/deliveries");
    await expect(title(page)).toHaveText("Delivery");
    await expect(main(page)).toContainText("This account can only look");
    await expect(main(page).getByRole("button")).toHaveCount(0);
    expect(await hrefs(page)).toEqual(["/deliveries/SO-0031", "/deliveries/SO-0032"]);
    await expect(link(page, "/deliveries/SO-0031").getByRole("listitem")).toHaveText([
      /Sen Sok\s*Waiting for goods\s*29 orders, 121 packs/,
      /Phnom\s*Waiting for goods\s*23 orders, 91 packs/,
    ]);
    await expect(link(page, "/deliveries/SO-0032").getByRole("listitem")).toHaveText([
      /Sen Sok\s*Ready for pickup\s*19 of 22 orders collected/,
      /Phnom\s*Ready for pickup\s*15 of 18 orders collected/,
    ]);
    // Finished yesterday or before.
    await expect(main(page)).not.toContainText(/SO-0030|SO-0029|SO-0027/);
    await link(page, "/deliveries/SO-0032").click();
    await expect(page).toHaveURL(`${baseURL}/deliveries/SO-0032`);
  });
});

test.describe("staff at Sen Sok", () => {
  test.use({ person: "dropoff-sen-sok" });

  test("see only Sen Sok, with the next thing to do", async ({ page, baseURL }) => {
    await page.goto("/deliveries");
    await expect(title(page)).toHaveText("Sen Sok drop-off point");
    await expect(link(page, "/deliveries/SO-0031/sen_sok")).toHaveText("Receive goods");
    await expect(link(page, "/deliveries/SO-0032/sen_sok")).toHaveText("Continue handing over");
    expect(await hrefs(page)).toHaveLength(2);
    await expect(main(page)).toContainText("121 packs, 29 orders");
    await expect(main(page)).toContainText("19 of 22 orders collected");
    await expect(main(page)).toContainText("You only see the goods for your own drop-off point.");
    await expect(main(page)).not.toContainText(/Phnom/);
    await expect(scan(page)).toHaveCount(1);
    await link(page, "/deliveries/SO-0031/sen_sok").click();
    await expect(page).toHaveURL(`${baseURL}/deliveries/SO-0031/sen_sok`);
  });

  test("can scan while the list still loads", async ({ page }) => {
    await page.goto("/account");
    await slowDown(page, 3000);
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Delivery" }).click();
    await expect(main(page).getByText("Loading")).toBeAttached();
    await scan(page).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(link(page, "/deliveries/SO-0031/sen_sok")).toHaveCount(0);
  });
});

test.describe("staff at both points", () => {
  test.use({ person: "dropoff-both" });

  test("see a section for each, and scan for the right one", async ({ page }) => {
    await page.goto("/deliveries");
    await expect(title(page)).toHaveText("Delivery");
    await expect(main(page).getByRole("heading", { level: 2 })).toHaveText([/^Sen Sok/, /Phnom/]);
    for (const [name, id] of [[/^Sen Sok/, "sen_sok"], [/Phnom/, "phnom_penh"]] as const) {
      await expect(section(page, name).locator(`a[href="/deliveries/SO-0031/${id}"]`)).toHaveText("Receive goods");
      await expect(section(page, name).locator(`a[href="/deliveries/SO-0032/${id}"]`)).toHaveText("Continue handing over");
      await expect(section(page, name).getByRole("button", { name: "Scan buyer code" })).toBeVisible();
    }
    expect(await hrefs(page)).toHaveLength(4);
  });
});

test.describe("a distributor who works at Sen Sok", () => {
  test.use({ person: "distributor-sen-sok" });

  test("sees work at Sen Sok and progress at the other point", async ({ page }) => {
    await page.goto("/deliveries");
    await expect(link(page, "/deliveries/SO-0031")).toBeVisible();
    expect(await hrefs(page)).toEqual([
      "/deliveries/SO-0031/sen_sok", "/deliveries/SO-0032/sen_sok", "/deliveries/SO-0031", "/deliveries/SO-0032",
    ]);
    await expect(section(page, /^Other/)).not.toContainText("Sen Sok");
    await expect(scan(page)).toHaveCount(1);
    await expect(main(page)).not.toContainText(/can only look|You only see/);
  });

  test.describe("at the end of the day", () => {
    test.use({ scenario: "day2-finish" });
    test("sees what was finished today last, without a button", async ({ page }) => {
      await page.goto("/deliveries");
      const cards = section(page, /^Sen Sok/).getByRole("heading", { level: 3 });
      await expect(cards).toHaveText(["Mixed vegetables", "Cucumber and pumpkin"]);
      await expect(link(page, "/deliveries/SO-0032/sen_sok")).toContainText(/Finished.*22 of 22 orders collected/);
      await expect(main(page)).not.toContainText("SO-0030");
    });
  });
});

test.describe("without the permission to receive goods", () => {
  test.use({ person: "dropoff-sen-sok" });
  test("the button is not there", async ({ page }) => {
    await page.route("**/api/v1/staff/me", async (route) => {
      const response = await route.fetch();
      const me = await response.json();
      delete me.permissions["DELIVERY.ARRIVE"];
      await route.fulfill({ response, json: me });
    });
    await page.goto("/deliveries");
    await expect(link(page, "/deliveries/SO-0032/sen_sok")).toBeVisible();
    await expect(link(page, "/deliveries/SO-0031/sen_sok")).toHaveCount(0);
  });
});

test.describe("with nothing to deliver", () => {
  test.use({ person: "dropoff-both", scenario: "empty" });
  test("says so once, and staff can still scan", async ({ page }) => {
    await page.goto("/deliveries");
    await expect(page.getByText("No deliveries today")).toHaveCount(1);
    await expect(scan(page)).toHaveCount(2);
  });
});

test.describe("when the list cannot load", () => {
  test.use({ person: "dropoff-sen-sok", requestsFail: true });
  test("staff can try again, and later errors keep the old list", async ({ page }) => {
    const list = "**/api/v1/staff/deliveries?*";
    await page.route(list, (route) => route.abort());
    await page.goto("/deliveries");
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible({ timeout: 15_000 });
    await expect(scan(page)).toBeEnabled();
    await page.unroute(list);
    await button(page, "Try again").click();
    await expect(link(page, "/deliveries/SO-0031/sen_sok")).toBeVisible();

    await page.route(list, (route) => route.abort());
    // The list refreshes every 15 seconds.
    await page.waitForEvent("requestfailed", { predicate: (one) => one.url().includes("/deliveries"), timeout: 20_000 });
    await expect(link(page, "/deliveries/SO-0031/sen_sok")).toBeVisible();
  });
});
