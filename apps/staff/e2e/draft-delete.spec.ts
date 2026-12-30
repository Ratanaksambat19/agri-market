import type { Page } from "@playwright/test";
import { button, expect, test, title } from "./fixtures";

// STAFF-6. The three steps are other tasks, so these tests only use the menu in their header, and the address.

test.use({ person: "distributor" });

const STEPS = ["items", "details", "check"].map((step) => `/sales/SO-0033/edit/${step}`);
const more = (page: Page) => button(page, "Draft options");
const yes = (page: Page) => button(page, "Yes, delete it");

async function ask(page: Page) {
  await more(page).click();
  await button(page, "Delete this draft").click();
  await expect(page.getByRole("dialog", { name: "Delete this draft?" })).toContainText("It cannot be brought back.");
}
async function byOther(page: Page, method: "PATCH" | "POST" | "DELETE", path: string, data?: object) {
  const answer = await page.request.fetch(`/api/v1/staff/${path}`, { method, data, headers: { Authorization: "Bearer distributor-sen-sok" } });
  expect(answer.ok(), path).toBe(true);
}
const draftExists = async (page: Page) =>
  (await page.request.get("/api/v1/staff/sales/SO-0033", { headers: { Authorization: "Bearer distributor" } })).ok();

for (const step of STEPS) {
  test(`deletes the draft from ${step}, after asking`, async ({ page, baseURL }) => {
    const sent: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "DELETE") sent.push(request.url());
    });
    await page.goto(step);
    await ask(page);
    await button(page, "Keep the draft").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await draftExists(page)).toBe(true);
    await ask(page);
    await yes(page).dblclick();
    await expect(page).toHaveURL(`${baseURL}/sales`);
    await expect(page.getByText("Draft deleted")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("main")).not.toContainText("SO-0033");
    expect(sent).toHaveLength(1);
    expect(await draftExists(page)).toBe(false);
  });
}

test("the back button closes the sheet, and not the screen", async ({ page, baseURL }) => {
  await page.goto("/sales");
  await page.goto(STEPS[0]);
  await more(page).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(baseURL + STEPS[0]);
});

test("a new sale has no menu", async ({ page }) => {
  await page.goto("/sales/new");
  await expect(title(page)).toBeVisible();
  await page.evaluate(() =>
    sessionStorage.setItem("agri-new-sale", JSON.stringify({ state: { items: [{ itemId: "it_1", offeredKg: 60 }] }, version: 0 })),
  );
  await expect(more(page)).toHaveCount(0);
  await page.goto("/sales/new/details");
  await expect(title(page)).toBeVisible();
  await expect(more(page)).toHaveCount(0);
});

test("a sale that is not a draft has no menu", async ({ page, baseURL }) => {
  await page.goto("/sales/SO-0031/edit/items");
  await expect(page).toHaveURL(`${baseURL}/sales/SO-0031`);
  await expect(title(page)).toBeVisible();
  await expect(more(page)).toHaveCount(0);
});

test.describe(() => {
  test.use({ person: "viewer" });
  test("someone who may only look has no menu", async ({ page }) => {
    for (const step of STEPS) {
      await page.goto(step);
      await expect(title(page)).toBeVisible();
      await expect(more(page)).toHaveCount(0);
    }
  });
});

test("does not delete what someone else just changed", async ({ page, baseURL }) => {
  await page.goto(STEPS[2]);
  await ask(page);
  await byOther(page, "PATCH", "sales/SO-0033", { name: "Their name" });
  await yes(page).click();
  await expect(page.getByText("Someone else changed this draft.")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(baseURL + STEPS[2]);
  expect(await draftExists(page)).toBe(true);
  await ask(page);
  await yes(page).click();
  await expect(page).toHaveURL(`${baseURL}/sales`);
});

test.describe("when a request fails", () => {
  test.use({ requestsFail: true });

  test("goes to the sale when someone else opened it", async ({ page, baseURL }) => {
    await page.goto(STEPS[0]);
    await ask(page);
    await byOther(page, "POST", "sales/SO-0033/publish", { version: 1 });
    await yes(page).click();
    await expect(page.getByText("This sale is already open.")).toBeVisible();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033`);
  });

  test("a draft that is already gone counts as deleted", async ({ page, baseURL }) => {
    await page.goto(STEPS[0]);
    await ask(page);
    await byOther(page, "DELETE", "sales/SO-0033");
    await yes(page).click();
    await expect(page.getByText("Draft deleted")).toBeVisible();
    await expect(page).toHaveURL(`${baseURL}/sales`);
  });

  test("a lost connection can be tried again", async ({ page, baseURL }) => {
    await page.goto(STEPS[1]);
    await ask(page);
    await page.route("**/api/v1/staff/sales/**", (route) => route.abort());
    await yes(page).click();
    const notice = page.getByText("We did not get an answer.");
    await expect(notice).toBeVisible();
    await button(page, "Keep the draft").click();
    await page.unrouteAll();
    // The next time starts without the old error.
    await ask(page);
    await expect(notice).toHaveCount(0);
    await yes(page).click();
    await expect(page).toHaveURL(`${baseURL}/sales`);
  });
});
