import type { Page } from "@playwright/test";
import { button, expect, failNext, load, test, title } from "./fixtures";

test.use({ person: "distributor" });

const card = (page: Page, number: string) => page.getByRole("main").getByRole("link", { name: new RegExp(number) });
const tab = (page: Page, name: string) => page.getByRole("tab", { name });
const create = (page: Page) => page.getByRole("link", { name: "Create a sale" });

/** Makes the pages of the list this short, so a few sales are enough to need more than one. */
async function shortPages(page: Page, limit: number) {
  await page.route(/\/staff\/sales\?/, (route) => route.continue({ url: `${route.request().url()}&limit=${limit}` }));
}

test("each status shows its own key fact", async ({ page }) => {
  await page.goto("/sales");
  await expect(card(page, "SO-0033")).toContainText("Draft");
  await expect(card(page, "SO-0033")).toContainText("40 kg, not opened yet");
  await expect(card(page, "SO-0031")).toContainText("130 of 300 kg ordered, closes 15:00");
  await expect(card(page, "SO-0031").getByRole("progressbar")).toHaveAttribute("aria-valuenow", "43");
  await expect(card(page, "SO-0030")).toContainText("Ready for pickup");
  await expect(card(page, "SO-0030")).toContainText("31 of 41 orders collected");
  await expect(card(page, "SO-0030").getByRole("progressbar")).toHaveAttribute("aria-valuenow", "75");

  await load(page, "day1-closed");
  await page.reload();
  await expect(card(page, "SO-0031")).toContainText("212 kg, 52 buyers");
  await expect(card(page, "SO-0031").getByRole("progressbar")).toHaveCount(0);
});

test("a card opens its sale, and going back keeps the tab", async ({ page, baseURL }) => {
  await page.goto("/sales");
  await tab(page, "Completed").click();
  await expect(card(page, "SO-0029")).toContainText("79 kg, 28 orders, 219,500 ៛");
  await expect(card(page, "SO-0029")).toContainText("26 collected, 2 not collected");
  await card(page, "SO-0029").click();
  await expect(page).toHaveURL(`${baseURL}/sales/SO-0029`);
  await page.goBack();
  await expect(tab(page, "Completed")).toHaveAttribute("aria-selected", "true");
  await create(page).click();
  await expect(page).toHaveURL(`${baseURL}/sales/new`);
});

test("Excel and PDF download the orders, and do not open the sale", async ({ page, baseURL }) => {
  await page.goto("/sales?tab=completed");
  for (const [name, format] of [["Excel", "XLSX"], ["PDF", "PDF"]]) {
    const sent = page.waitForRequest((request) => request.url().endsWith("/sales/SO-0029/exports"));
    const file = page.waitForEvent("download");
    await button(page, name).first().click();
    expect((await sent).postDataJSON()).toEqual({ type: "ORDERS", format });
    await file;
    await expect(page).toHaveURL(`${baseURL}/sales?tab=completed`);
  }
});

test.describe("when requests fail", () => {
  test.use({ requestsFail: true });

  test("a file that fails says so, until it works", async ({ page }) => {
    await page.goto("/sales?tab=completed");
    await expect(card(page, "SO-0029")).toBeVisible();
    await page.request.post("/__mock/next", { data: { status: 500, method: "POST" } });
    await button(page, "Excel").first().click();
    const problem = page.getByText("The file could not be downloaded.");
    await expect(problem).toBeVisible();
    const file = page.waitForEvent("download");
    await button(page, "Excel").first().click();
    await file;
    await expect(problem).toHaveCount(0);
  });

  test("a page of the list that fails keeps the others, and can be tried again", async ({ page }) => {
    await shortPages(page, 2);
    let broken = true;
    let asked = 0;
    await page.route(/cursor=/, (route) => {
      asked++;
      return broken ? route.fulfill({ status: 400, json: { code: "INVALID_INPUT" } }) : route.fallback();
    });
    await page.goto("/sales");
    await expect(page.getByText("The rest of the list could not be loaded.")).toBeVisible();
    await expect(card(page, "SO-0033")).toBeVisible();
    // It is not asked for again by itself, without end.
    await page.waitForTimeout(1000);
    expect(asked).toBe(1);
    broken = false;
    await button(page, "Try again").click();
    await expect(card(page, "SO-0030")).toBeVisible();
    await expect(button(page, "Try again")).toHaveCount(0);
  });

  test("a list that does not load can be tried again", async ({ page }) => {
    await page.goto("/sales");
    await expect(card(page, "SO-0031")).toBeVisible();
    await failNext(page, 400, "INVALID_INPUT");
    await tab(page, "Completed").click();
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
    await button(page, "Try again").click();
    await expect(card(page, "SO-0029")).toBeVisible();
  });
});

test("the next page loads when the end of the list comes into view", async ({ page }) => {
  const input = { name: "Many", provinceId: "battambang", sellingDate: "2030-01-01", closingTime: "15:00", items: [{ itemId: "it_1", offeredKg: 5 }] };
  for (let count = 0; count < 26; count++) {
    const answer = await page.request.post("/api/v1/staff/sales", { data: input, headers: { Authorization: "Bearer distributor" } });
    expect(answer.ok()).toBe(true);
  }
  await shortPages(page, 10);
  await page.goto("/sales");
  await expect(card(page, "SO-0059")).toBeVisible();
  // Two more pages are still far below.
  await page.waitForTimeout(500);
  await expect(card(page, "SO-0050")).toHaveCount(1);
  await expect(card(page, "SO-0049")).toHaveCount(0);
  await card(page, "SO-0050").scrollIntoViewIfNeeded();
  await expect(card(page, "SO-0040")).toHaveCount(1);
  await card(page, "SO-0040").scrollIntoViewIfNeeded();
  await card(page, "SO-0030").scrollIntoViewIfNeeded();
  // The end: every sale once, and nothing that still loads.
  await expect(page.getByRole("main").getByRole("link", { name: /SO-/ })).toHaveCount(30);
  await expect(page.getByRole("main").getByText("Loading")).toHaveCount(0);
});

test.describe("without sales", () => {
  test.use({ scenario: "empty" });
  test("both tabs say so", async ({ page }) => {
    await page.goto("/sales");
    await expect(page.getByRole("heading", { name: "No sales yet" })).toBeVisible();
    await expect(create(page)).toBeVisible();
    await tab(page, "Completed").click();
    await expect(page.getByRole("heading", { name: "No completed sales yet" })).toBeVisible();
  });
});

test.describe("someone who may only look", () => {
  test.use({ person: "viewer" });
  test("cannot create, download or open a draft", async ({ page }) => {
    await page.goto("/sales");
    await expect(title(page)).toHaveText("Sales");
    await expect(card(page, "SO-0031")).toBeVisible();
    await expect(create(page)).toHaveCount(0);
    // The draft is there, but it is no link: its page would say "You cannot open this page".
    await expect(page.getByText("40 kg, not opened yet")).toBeVisible();
    await expect(card(page, "SO-0033")).toHaveCount(0);
    await tab(page, "Completed").click();
    await expect(card(page, "SO-0029")).toBeVisible();
    await expect(button(page, /Excel|PDF/)).toHaveCount(0);
  });
});
