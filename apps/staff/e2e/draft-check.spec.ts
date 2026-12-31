import type { Page } from "@playwright/test";
import { button, expect, test } from "./fixtures";

// STAFF-5. The open sale and the other steps are other tasks, so these tests look at the address.

test.use({ person: "distributor" });

const CHECK = "/sales/SO-0033/edit/check";
const open = (page: Page) => button(page, "Open and post to Telegram");
const yes = (page: Page) => page.getByRole("dialog").getByRole("button", { name: "Yes, open the sale" });

async function byOther(page: Page, method: "PATCH" | "POST" | "DELETE", path: string, data?: object) {
  const answer = await page.request.fetch(`/api/v1/staff/${path}`, { method, data, headers: { Authorization: "Bearer distributor-sen-sok" } });
  expect(answer.ok(), path).toBe(true);
}
/** A date so many days from the mock's today. */
async function dayFromNow(page: Page, days: number) {
  const { time } = (await (await page.request.get("/__mock")).json()) as { time: string };
  return new Date(Date.parse(time) + (days * 24 + 7) * 3_600_000).toISOString().slice(0, 10);
}
function countOpens(page: Page) {
  const count = { value: 0 };
  page.on("request", (request) => {
    if (request.url().endsWith("/publish")) count.value++;
  });
  return count;
}

test("shows the post as buyers will read it, and the summary", async ({ page }) => {
  await byOther(page, "PATCH", "sales/SO-0033", { name: "Beans & <i>more</i>" });
  await page.goto(CHECK);
  const main = page.getByRole("main");
  await expect(main.locator("b")).toHaveText("Beans & <i>more</i>");
  await expect(main).toContainText("សណ្ដែកកួរ: 4,500 ៛/គីឡូ");
  await expect(main).toContainText("បញ្ជាទិញ");
  await expect(main).toContainText("1 item, 40 kg");
  await expect(main).toContainText(/Orders close at\s*18:00/);
  await expect(main).toContainText("this sale cannot be deleted");
  await expect(page.getByRole("link", { name: "Go back and edit" })).toHaveAttribute("href", "/sales/SO-0033/edit/items");
});

test("asks first, and opens the sale once however quickly it is tapped", async ({ page, baseURL }) => {
  const opens = countOpens(page);
  await page.goto(CHECK);
  await open(page).click();
  await button(page, "Not yet").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(opens.value).toBe(0);
  await open(page).dblclick();
  await expect(yes(page)).toBeVisible();
  await yes(page).evaluate((one: HTMLElement) => {
    for (let tap = 0; tap < 5; tap++) one.click();
  });
  await expect(page).toHaveURL(`${baseURL}/sales/SO-0033`);
  await expect(page.getByText("The sale is open")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(opens.value).toBe(1);
  // Going back never shows the draft again.
  await page.goto(CHECK);
  await expect(page).toHaveURL(`${baseURL}/sales/SO-0033`);
});

test("a sale for a later day says when it can open", async ({ page }) => {
  await byOther(page, "PATCH", "sales/SO-0033", { sellingDate: await dayFromNow(page, 1) });
  await page.goto(CHECK);
  await expect(page.getByText(/^You can open this sale on \d\d\/\d\d\/\d{4}\.$/)).toBeVisible();
  await expect(open(page)).toHaveCount(0);
});

for (const [problem, change, text, link, step] of [
  ["its selling day has passed", async (page: Page) => ({ sellingDate: await dayFromNow(page, -1) }), "The selling day has passed.", "Change the sale details", "details"],
  ["its closing time has passed", async () => ({ closingTime: "10:00" }), "The closing time has passed.", "Change the sale details", "details"],
] as const) {
  test(`says that ${problem}, with a link to that step`, async ({ page, baseURL }) => {
    await byOther(page, "PATCH", "sales/SO-0033", await change(page));
    await page.goto(CHECK);
    await expect(page.getByText(text)).toBeVisible();
    await expect(open(page)).toHaveCount(0);
    await page.getByRole("link", { name: link }).click();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033/edit/${step}`);
  });
}

test("says that an item is hidden, with a link to the items", async ({ page, baseURL }) => {
  await byOther(page, "PATCH", "items/it_2", { hidden: true });
  await page.goto(CHECK);
  await expect(page.getByText("One of the items is hidden")).toBeVisible();
  await expect(open(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Change the items" }).click();
  await expect(page).toHaveURL(`${baseURL}/sales/SO-0033/edit/items`);
});

test.describe("when it cannot be opened", () => {
  test.use({ requestsFail: true });

  test("what only the server finds also has a link to its step", async ({ page }) => {
    await page.goto(CHECK);
    await expect(open(page)).toBeVisible();
    await byOther(page, "PATCH", "items/it_2", { hidden: true });
    await open(page).click();
    await yes(page).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Change the items" })).toBeVisible();
    await expect(open(page)).toHaveCount(0);
  });

  test("someone else changed it: shows the new version", async ({ page, baseURL }) => {
    await page.goto(CHECK);
    await expect(open(page)).toBeVisible();
    await byOther(page, "PATCH", "sales/SO-0033", { closingTime: "17:00", name: "Their name" });
    await open(page).click();
    await yes(page).click();
    await expect(page.getByText("Someone changed this sale. Check it again.")).toBeVisible();
    await expect(page.getByRole("main")).toContainText(/Orders close at\s*17:00/);
    await expect(page.getByRole("main").locator("b")).toHaveText("Their name");
    await open(page).click();
    await yes(page).click();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033`);
  });

  test("someone else opened it: goes to the sale", async ({ page, baseURL }) => {
    await page.goto(CHECK);
    await open(page).click();
    await byOther(page, "POST", "sales/SO-0033/publish", { version: 1 });
    await yes(page).click();
    await expect(page.getByText("This sale is already open.")).toBeVisible();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033`);
  });

  test("someone else deleted it: goes to the list", async ({ page, baseURL }) => {
    await page.goto(CHECK);
    await open(page).click();
    await byOther(page, "DELETE", "sales/SO-0033");
    await yes(page).click();
    await expect(page.getByText("This draft was deleted.")).toBeVisible();
    await expect(page).toHaveURL(`${baseURL}/sales`);
  });

  test("a lost connection: stays, and can be tried again", async ({ page, baseURL }) => {
    await page.goto(CHECK);
    await expect(open(page)).toBeVisible();
    await page.route("**/api/v1/staff/sales/**", (route) => route.abort());
    await open(page).click();
    await yes(page).click();
    await expect(page.getByText("We did not get an answer")).toBeVisible();
    await expect(page).toHaveURL(baseURL + CHECK);
    await page.unrouteAll();
    await open(page).click();
    await yes(page).click();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033`);
  });

  test("a preview that does not load can be tried again, and the sale can still open", async ({ page }) => {
    await page.route("**/post-preview", (route) => route.fulfill({ status: 400, json: { code: "INVALID_INPUT" } }));
    await page.goto(CHECK);
    await expect(button(page, "Try again")).toBeVisible();
    await expect(page.getByRole("main")).toContainText("1 item, 40 kg");
    await expect(open(page)).toBeVisible();
    await page.unrouteAll();
    await button(page, "Try again").click();
    await expect(page.getByRole("main")).toContainText("សណ្ដែកកួរ: 4,500 ៛/គីឡូ");
  });
});

test("someone who may not open sales sees the check screen, but no button for it", async ({ page }) => {
  await page.route("**/api/v1/staff/me", async (route) => {
    const answer = await route.fetch();
    const me = await answer.json();
    delete me.permissions["SALES.PUBLISH"];
    await route.fulfill({ response: answer, json: me });
  });
  await page.goto(CHECK);
  await expect(page.getByRole("main")).toContainText("1 item, 40 kg");
  await expect(page.getByRole("link", { name: "Go back and edit" })).toBeVisible();
  await expect(open(page)).toHaveCount(0);
});
