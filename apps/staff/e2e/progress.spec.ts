import type { Page } from "@playwright/test";
import { button, expect, test, title } from "./fixtures";

const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const points = (page: Page) => main(page).getByRole("heading", { level: 2 });
const sort = (page: Page) => main(page).getByRole("link", { name: "Sort by buyer" });
const SALE = "/api/v1/staff/sales/";

test.use({ scenario: "day2-pickup" });

test.describe("a distributor", () => {
  test.use({ person: "distributor" });

  test("sees every point, before and after the goods arrived", async ({ page, baseURL }) => {
    await page.goto("/deliveries/SO-0031");
    await expect(title(page)).toHaveText("Mixed vegetables");
    await expect(points(page)).toHaveText(["Sen Sok", /Phnom/]);
    await expect(main(page)).toContainText(
      /Sen Sok\s*Ready for pickup\s*Received\s*121 of 121 packs\s*Goods arrived\s*12:55\s*Received by\s*Sophea\s*Collected\s*12 of 29 orders/,
    );
    await expect(main(page)).toContainText(/Phnom\s*Waiting for goods\s*Expected\s*91 packs\s*To hand over\s*23 orders\s*Sort by buyer/);
    await expect(main(page).getByRole("progressbar")).toHaveCount(1);
    await expect(main(page)).toContainText("both drop-off points have finished");
    await sort(page).click();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0031/sorting`);
  });

  test("does not wait for the sale", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(`**${SALE}SO-0031`, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/deliveries/SO-0031");
    await expect(points(page)).toHaveCount(2);
    await expect(sort(page)).toHaveCount(0);
    release();
    await expect(sort(page)).toBeVisible();
  });

  test("sees the difference in words, and who finished", async ({ page }) => {
    await page.goto("/deliveries/SO-0030");
    // 41 packs were expected at one of the points, and one was missing.
    await expect(main(page)).toContainText(/\d+ of \d+ packs\s*1 pack short/);
    await expect(main(page).getByText(/short|extra/)).toHaveCount(1);
    await expect(main(page)).toContainText(/Pickup finished\s*\d\d\/\d\d\/\d{4}, 17:20\s*Finished by\s*Chenda/);
    await expect(main(page)).not.toContainText("both drop-off points have finished");
  });

  test("sees extra packs in words", async ({ page }) => {
    const sent = await page.request.post("/api/v1/staff/deliveries/SO-0031/phnom_penh/arrive", {
      headers: { Authorization: "Bearer dropoff-both" }, data: { receivedPacks: 94 },
    });
    expect(sent.ok()).toBe(true);
    await page.goto("/deliveries/SO-0031");
    await expect(main(page)).toContainText(/94 of 91 packs\s*3 packs extra/);
  });

  test("sees a sale that is too old for the list", async ({ page }) => {
    await page.route("**/api/v1/staff/deliveries?*", (route) => route.fulfill({ json: { sales: [], nextCursor: null } }));
    await page.goto("/deliveries/SO-0027");
    await expect(points(page)).toHaveText(["Sen Sok", /Phnom/]);
    await expect(main(page)).toContainText("Finished by");
    await expect(sort(page)).toBeVisible();
    // Still open, so there is nothing to deliver.
    await page.goto("/deliveries/SO-0033");
    await expect(page.getByRole("heading", { name: "We cannot find this delivery" })).toBeVisible();
  });
});

for (const [person, seen] of [["dropoff-sen-sok", ["Sen Sok"]], ["dropoff-both", ["Sen Sok", /Phnom/]]] as const) {
  test.describe(() => {
    test.use({ person });
    test(`${person} sees only their own points, and never loads the sale`, async ({ page }) => {
      const asked: string[] = [];
      page.on("request", (request) => request.url().includes(SALE) && asked.push(request.url()));
      await page.goto("/deliveries/SO-0031");
      await expect(points(page)).toHaveText([...seen]);
      await expect(main(page)).toContainText("121 of 121 packs");
      await expect(sort(page)).toHaveCount(0);
      expect(asked).toEqual([]);
    });
  });
}

test.describe("one point", () => {
  test.use({ person: "dropoff-both" });
  test("shows only that one when it is finished", async ({ page }) => {
    await page.goto("/deliveries/SO-0030/sen_sok");
    await expect(title(page)).toHaveText("Morning glory and long beans");
    await expect(points(page)).toHaveText(["Sen Sok"]);
    await expect(main(page)).toContainText(/Finished by\s*Sophea/);
  });
});

test.describe("when it cannot load", () => {
  test.use({ person: "dropoff-sen-sok", requestsFail: true });

  test("staff can try again", async ({ page }) => {
    const list = "**/api/v1/staff/deliveries?*";
    await page.route(list, (route) => route.abort());
    await page.goto("/deliveries/SO-0031");
    await expect(button(page, "Try again")).toBeVisible({ timeout: 15_000 });
    await page.unroute(list);
    await button(page, "Try again").click();
    await expect(points(page)).toHaveText(["Sen Sok"]);
  });

  test("an unknown sale says so, with a way back", async ({ page, baseURL }) => {
    await page.goto("/deliveries/SO-9999");
    await expect(page.getByRole("heading", { name: "We cannot find this delivery" })).toBeVisible();
    await main(page).getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL(`${baseURL}/deliveries`);
  });
});
