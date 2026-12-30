import type { Page } from "@playwright/test";
import { button, expect, slowDown, test, title } from "./fixtures";

const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const points = (page: Page) => main(page).getByRole("listitem");
const download = (page: Page) => page.waitForEvent("download");

test.describe("a closed sale", () => {
  test.use({ person: "distributor", scenario: "day1-closed" });

  test("shows the total for the province, the value and every drop-off point", async ({ page, baseURL }) => {
    await page.goto("/sales/SO-0031");
    await expect(title(page)).toHaveText("Mixed vegetables");
    await expect(main(page)).toContainText("Closed");
    await expect(main(page)).toContainText("212 kg, 52 buyers");
    await expect(main(page)).toContainText(/Morning glory\s*56 kg/);
    await expect(main(page)).toContainText(/Total\s*212 kg/);
    await expect(main(page)).toContainText("652,500 ៛");
    await expect(points(page)).toHaveCount(2);
    await expect(points(page).nth(0)).toHaveText(/Sen Sok\s*Waiting for goods\s*29 orders, 121 packs/);
    await expect(points(page).nth(1)).toHaveText(/Phnom.*Waiting for goods\s*23 orders, 91 packs/);

    await points(page).nth(1).click();
    await expect(page).toHaveURL(`${baseURL}/deliveries/SO-0031`);
  });

  test("leads to sorting by buyer and to the orders", async ({ page }) => {
    await page.goto("/sales/SO-0031");
    await expect(main(page).locator('a[href="/sales/SO-0031/sorting"]')).toBeVisible();
    await expect(main(page).locator('a[href="/sales/SO-0031/orders"]')).toBeVisible();
  });

  test("downloads the total for the province, and only the pressed button is busy", async ({ page }) => {
    await page.goto("/sales/SO-0031");
    await expect(points(page).nth(1)).toContainText("orders");
    await slowDown(page, 700);
    const sent = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/exports"));
    const file = download(page);
    await button(page, "Excel").click();
    expect((await sent).postDataJSON()).toEqual({ type: "PROVINCE_TOTAL", format: "XLSX" });
    await expect(button(page, "Excel")).toBeDisabled();
    await expect(button(page, "PDF")).toBeEnabled();
    expect((await file).suggestedFilename()).toBe("SO-0031-province-total.xlsx");
    await expect(button(page, "Excel")).toBeEnabled();

    const second = download(page);
    await button(page, "PDF").click();
    expect((await second).suggestedFilename()).toBe("SO-0031-province-total.pdf");
  });

  test.describe("when requests fail", () => {
    test.use({ requestsFail: true });

    test("a file that fails says so, until the next try", async ({ page }) => {
      await page.goto("/sales/SO-0031");
      await page.route("**/exports", (route) => route.abort());
      await button(page, "Excel").click();
      const warning = main(page).getByRole("alert");
      await expect(warning).toContainText("could not be downloaded");
      await page.unroute("**/exports");
      const file = download(page);
      await button(page, "PDF").click();
      await expect(warning).toHaveCount(0);
      await file;
    });

    test("the rest of the screen does not wait for the status of a point", async ({ page }) => {
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      await page.route("**/api/v1/staff/deliveries/SO-0031/*", async (route) => {
        await held;
        await route.fulfill({ status: 404, json: { code: "NOT_FOUND" } });
      });
      await page.goto("/sales/SO-0031");
      await expect(main(page)).toContainText("652,500 ៛");
      await expect(button(page, "Excel")).toBeEnabled();
      await expect(points(page).nth(0)).toHaveText("Sen Sok");
      release();
      // What the sale itself knows.
      await expect(points(page).nth(0)).toHaveText(/Sen Sok\s*29 buyers, 121 packs/);
    });
  });

  test("someone who may not see deliveries gets no status and no link", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (request) => request.url().includes("/deliveries") && asked.push(request.url()));
    await page.route("**/api/v1/staff/me", async (route) => {
      const response = await route.fetch();
      const me = await response.json();
      delete me.permissions["DELIVERY.VIEW"];
      await route.fulfill({ response, json: me });
    });
    await page.goto("/sales/SO-0031");
    await expect(points(page).nth(0)).toHaveText(/Sen Sok\s*29 buyers, 121 packs/);
    await expect(main(page).locator('a[href^="/deliveries"]')).toHaveCount(0);
    expect(asked).toEqual([]);
  });
});

test.describe("a sale whose deliveries have moved on", () => {
  test.use({ person: "viewer", scenario: "day2" });

  test("still counts as closed, and a viewer gets no files", async ({ page }) => {
    await page.goto("/sales/SO-0032");
    await expect(main(page)).toContainText("Send the total to the province");
    await expect(main(page)).toContainText("146 kg, 40 buyers");
    await expect(points(page).nth(0)).toContainText("Ready for pickup");
    await expect(button(page, /Excel|PDF/)).toHaveCount(0);
    await expect(main(page)).not.toContainText("Download it");
  });

  test("a completed sale shows how it ended, instead of the total for the province", async ({ page }) => {
    await page.goto("/sales/SO-0027");
    await expect(main(page)).toContainText("Completed");
    await expect(main(page)).toContainText(/Total weight\s*66 kg\s*Orders\s*21\s*Not collected\s*1\s*Total value\s*202,500 ៛/);
    await expect(main(page)).not.toContainText("Send the total");
    await expect(points(page).nth(0)).toContainText("Finished");
  });
});

test.describe("a sale without orders", () => {
  test.use({ person: "distributor" });

  test("says so, and offers nothing to download", async ({ page }) => {
    const draft = "/api/v1/staff/sales/SO-0033";
    const headers = { Authorization: "Bearer distributor" };
    const { version } = await (await page.request.get(draft, { headers })).json();
    expect((await page.request.post(`${draft}/publish`, { headers, data: { version } })).ok()).toBe(true);
    expect((await page.request.post("/__mock/close-sale", { data: { saleNumber: "SO-0033" } })).ok()).toBe(true);
    await page.goto("/sales/SO-0033");
    await expect(page.getByRole("heading", { name: "No orders" })).toBeVisible();
    await expect(button(page, /Excel|PDF/)).toHaveCount(0);
  });
});
