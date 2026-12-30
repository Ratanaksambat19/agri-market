import type { Page } from "@playwright/test";
import { button, expect, test } from "./fixtures";

// STAFF-4. Steps 1 and 3 are other tasks, so these tests put the items in place themselves, and look at the address.

test.use({ person: "distributor" });

const NEW = "/sales/new/details";
const DRAFT = "/sales/SO-0033/edit/details";
const ITEMS = [{ itemId: "it_1", offeredKg: 60 }, { itemId: "it_2", offeredKg: 40 }];

const name = (page: Page) => page.getByRole("textbox", { name: "Name buyers will see" });
const field = (page: Page, label: string) => page.getByRole("combobox", { name: label });

/** Opens step 2 of a new sale, as after step 1. */
async function openNew(page: Page, more: object = {}) {
  await page.goto("/sales/new");
  await page.evaluate(
    (state) => sessionStorage.setItem("agri-new-sale", JSON.stringify({ state, version: 0 })),
    { items: ITEMS, ...more },
  );
  await page.goto(NEW);
  await expect(name(page)).toBeVisible();
}
const kept = (page: Page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("agri-new-sale") ?? "{}").state as Record<string, unknown>);

const FILLED = { name: "Mixed vegetables", provinceId: "kampong_thom" };

/** The drafts on the server. */
async function drafts(page: Page) {
  const answer = await page.request.get("/api/v1/staff/sales?tab=in_progress", { headers: { Authorization: "Bearer distributor" } });
  const { sales } = (await answer.json()) as { sales: { number: string; name: string; status: string; sellingDate: string; closesAt: string }[] };
  return sales.filter(({ status }) => status === "draft");
}
async function byOther(page: Page, method: "PATCH" | "POST" | "DELETE", path: string, data?: object) {
  const answer = await page.request.fetch(`/api/v1/staff/${path}`, { method, data, headers: { Authorization: "Bearer distributor-sen-sok" } });
  expect(answer.ok(), path).toBe(true);
}

test("a new sale starts today at 15:00, and pickup is always the next day", async ({ page }) => {
  await openNew(page);
  await expect(field(page, "Orders close at")).toHaveValue("15:00");
  await expect(field(page, "Orders close at").locator("option")).toHaveText(["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"]);
  const days = field(page, "Selling day");
  const labels = await days.locator("option").allTextContents();
  expect(labels).toHaveLength(7);
  const pickup = page.getByText("Pickup day").locator("xpath=following-sibling::p");
  await expect(pickup).toHaveText(labels[1]);
  for (const day of [1, 4]) {
    await days.selectOption({ label: labels[day] });
    await expect(pickup).toHaveText(labels[day + 1]);
  }
});

for (const press of ["Continue", "Save as draft"]) {
  test(`"${press}" with empty fields shows errors, and saves nothing`, async ({ page, baseURL }) => {
    await openNew(page);
    await button(page, press).click();
    await expect(name(page)).toBeFocused();
    await expect(name(page)).toHaveAccessibleDescription("Enter a name.");
    await expect(field(page, "Goods from province")).toHaveAccessibleDescription("Choose a province.");
    await name(page).fill("   ");
    await expect(name(page)).toHaveAccessibleDescription("Enter a name.");
    // Each error goes away when its field is right.
    await name(page).fill("Mixed vegetables");
    await expect(page.getByText("Enter a name.")).toHaveCount(0);
    await button(page, press).click();
    await expect(field(page, "Goods from province")).toBeFocused();
    await expect(page).toHaveURL(baseURL + NEW);
    expect(await drafts(page)).toHaveLength(1);
  });
}

test("a closing time that has passed today is refused", async ({ page }) => {
  // It is 11:40.
  await openNew(page, { ...FILLED, closingTime: "11:00" });
  await button(page, "Save as draft").click();
  await expect(field(page, "Orders close at")).toHaveAccessibleDescription(/This time has passed/);
  await field(page, "Selling day").selectOption({ index: 1 });
  await expect(page.getByText("This time has passed")).toHaveCount(0);
});

test("Save as draft, pressed twice, makes one draft and goes to the list", async ({ page, baseURL }) => {
  await openNew(page);
  await name(page).fill(" Mixed vegetables ");
  await field(page, "Goods from province").selectOption({ label: "Kampong Thom" });
  await field(page, "Orders close at").selectOption("16:00");
  await button(page, "Save as draft").dblclick();
  await expect(page).toHaveURL(`${baseURL}/sales`);
  await expect(page.getByText("Draft saved")).toBeVisible();
  const [draft, ...others] = await drafts(page);
  expect(others).toHaveLength(1);
  expect(draft).toMatchObject({ name: "Mixed vegetables", status: "draft", offeredKg: 100, itemCount: 2 });
  expect(await kept(page)).toEqual({});
  // The form is not in the history any more.
  await page.goBack();
  await expect(page).toHaveURL(`${baseURL}/sales/new`);
});

test("Continue makes the draft, and opens step 3 in its place", async ({ page, baseURL }) => {
  await openNew(page, FILLED);
  await button(page, "Continue").dblclick();
  await expect(page).toHaveURL(`${baseURL}/sales/SO-0034/edit/check`);
  expect(await drafts(page)).toHaveLength(2);
  await page.goBack();
  await expect(page).not.toHaveURL(baseURL + NEW);
});

test("going back to step 1 keeps what was typed, also after a reload", async ({ page, baseURL }) => {
  await openNew(page);
  await name(page).fill("Fresh from the farm");
  await field(page, "Goods from province").selectOption({ label: "Takeo" });
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(`${baseURL}/sales/new`);
  expect(await kept(page)).toEqual({ items: ITEMS, name: "Fresh from the farm", provinceId: "takeo" });
  await page.goto(NEW);
  await expect(name(page)).toHaveValue("Fresh from the farm");
  await expect(field(page, "Goods from province")).toHaveValue("takeo");
});

test("the browser's back button after a new draft opens that draft, and never an empty new sale", async ({ page, baseURL }) => {
  await page.goto("/sales");
  await page.getByRole("link", { name: "Create a sale" }).click();
  await page.getByRole("checkbox").first().check();
  await button(page, "Continue, 1 item").click();
  await name(page).fill("Back again");
  await field(page, "Goods from province").selectOption("kampong_thom");
  await button(page, "Continue").click();
  await expect(page).toHaveURL(/\/edit\/check$/);
  const number = page.url().split("/").at(-3);
  await page.goBack();
  await expect(page).toHaveURL(`${baseURL}/sales/${number}/edit/items`);
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await page.goBack();
  await expect(page).toHaveURL(`${baseURL}/sales`);
  await page.getByRole("link", { name: "Create a sale" }).click();
  await expect(page).toHaveURL(`${baseURL}/sales/new`);
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
});

test("the next new sale starts empty", async ({ page, baseURL }) => {
  await openNew(page, FILLED);
  await button(page, "Save as draft").click();
  await expect(page).toHaveURL(`${baseURL}/sales`);
  await openNew(page);
  await expect(name(page)).toHaveValue("");
  // Next.js has an empty alert of its own.
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toHaveCount(0);
});

test.describe("when the answer of a new draft gets lost", () => {
  test.use({ requestsFail: true });

  /** The server makes the draft, or not, but the phone never hears of it. */
  async function loseAnswer(page: Page, { saves, listFails = false }: { saves: boolean; listFails?: boolean }) {
    await page.route("**/api/v1/staff/sales", async (route) => {
      if (route.request().method() === "POST" && saves) await route.fetch();
      await route.abort();
    });
    if (listFails) await page.route("**/api/v1/staff/sales?*", (route) => route.abort());
  }

  test("it finds the draft, and goes on with that one", async ({ page, baseURL }) => {
    await openNew(page, FILLED);
    await loseAnswer(page, { saves: true });
    await button(page, "Continue").click();
    await expect(page.getByText("Your draft is already saved: SO-0034.")).toBeVisible();
    await expect(button(page, "Save as draft")).toHaveCount(0);
    await button(page, "Continue").click();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0034/edit/check`);
    expect(await drafts(page)).toHaveLength(2);
    expect(await kept(page)).toEqual({});
  });

  test("it cannot be sent again before the list has been seen, also after a reload", async ({ page }) => {
    await openNew(page, FILLED);
    await loseAnswer(page, { saves: true, listFails: true });
    await button(page, "Continue").click();
    await expect(page.getByText("your draft may already be saved")).toBeVisible({ timeout: 15_000 });
    await expect(button(page, "Continue")).toHaveCount(0);
    await expect(button(page, "Save as draft")).toHaveCount(0);
    await page.reload();
    await expect(name(page)).toHaveValue("Mixed vegetables");
    await expect(button(page, "Save as draft")).toHaveCount(0);
    await expect(page.getByText("your draft may already be saved")).toBeVisible({ timeout: 15_000 });
    await page.unrouteAll();
    await button(page, "Try again").click();
    await expect(page.getByText("Your draft is already saved: SO-0034.")).toBeVisible();
    expect(await drafts(page)).toHaveLength(2);
  });

  test("it can be sent again when the list does not have it", async ({ page, baseURL }) => {
    await openNew(page, FILLED);
    await loseAnswer(page, { saves: false });
    await button(page, "Save as draft").click();
    await expect(page.getByText("your draft is not in the list")).toBeVisible();
    await expect(page).toHaveURL(baseURL + NEW);
    await page.unrouteAll();
    await button(page, "Save as draft").click();
    await expect(page).toHaveURL(`${baseURL}/sales`);
    expect(await drafts(page)).toHaveLength(2);
  });

  test("a refused draft says why, and nothing needs to be looked up", async ({ page, baseURL }) => {
    await openNew(page, FILLED);
    await byOther(page, "PATCH", "items/it_1", { hidden: true });
    await button(page, "Continue").click();
    await expect(page.getByText("One of the items can no longer be sold.")).toBeVisible();
    await expect(button(page, "Continue")).toBeEnabled();
    await page.getByRole("link", { name: "Choose items again" }).click();
    await expect(page).toHaveURL(`${baseURL}/sales/new`);
    expect(await drafts(page)).toHaveLength(1);
  });
});

test("nobody leaves while a new draft is on its way", async ({ page, baseURL }) => {
  await openNew(page, FILLED);
  let answer = () => {};
  await page.route("**/api/v1/staff/sales", async (route) => {
    await new Promise<void>((resolve) => (answer = resolve));
    await route.continue();
  });
  await button(page, "Continue").click();
  await expect(button(page, "Continue")).toBeDisabled();
  await expect(button(page, "Save as draft")).toBeDisabled();
  await page.getByRole("link", { name: "Back" }).click();
  await page.goBack();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(baseURL + NEW);
  answer();
  await expect(page).toHaveURL(`${baseURL}/sales/SO-0034/edit/check`);
});

test.describe("in a draft", () => {
  test("Continue saves only what changed, and opens step 3", async ({ page, baseURL }) => {
    const sent: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() === "PATCH") sent.push(request.postDataJSON());
    });
    await page.goto(DRAFT);
    await expect(name(page)).toHaveValue("Long beans");
    await expect(field(page, "Goods from province")).toHaveValue("kampong_thom");
    await expect(field(page, "Orders close at")).toHaveValue("18:00");
    await button(page, "Continue").click();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033/edit/check`);
    expect(sent).toEqual([]);
    await page.goto(DRAFT);
    await field(page, "Orders close at").selectOption("17:00");
    await button(page, "Continue").dblclick();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033/edit/check`);
    expect(sent).toEqual([{ closingTime: "17:00" }]);
  });

  test("needs every field too", async ({ page, baseURL }) => {
    await page.goto(DRAFT);
    await name(page).fill("");
    await button(page, "Save as draft").click();
    await expect(page.getByText("Enter a name.")).toBeVisible();
    await expect(page).toHaveURL(baseURL + DRAFT);
    await name(page).fill("Beans");
    await button(page, "Save as draft").click();
    await expect(page).toHaveURL(`${baseURL}/sales`);
    expect((await drafts(page)).map((draft) => draft.name)).toEqual(["Beans"]);
  });

  test("going back keeps what was typed", async ({ page, baseURL }) => {
    await page.goto(DRAFT);
    await name(page).fill("Not saved yet");
    await page.getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033/edit/items`);
    await page.goBack();
    await expect(name(page)).toHaveValue("Not saved yet");
  });

  test("says that its selling day has passed", async ({ page }) => {
    await byOther(page, "PATCH", "sales/SO-0033", { sellingDate: "2020-01-02" });
    await page.goto(DRAFT);
    await expect(page.getByText("This day has passed.")).toBeVisible();
    await button(page, "Continue").click();
    await expect(field(page, "Selling day")).toBeFocused();
    await field(page, "Selling day").selectOption({ index: 1 });
    await expect(page.getByText("This day has passed.")).toHaveCount(0);
  });

  test("shows the new version when someone else changed it", async ({ page, baseURL }) => {
    await page.goto(DRAFT);
    await name(page).fill("Mine");
    await byOther(page, "PATCH", "sales/SO-0033", { name: "Theirs" });
    await button(page, "Continue").click();
    await expect(page.getByText("Someone else changed this draft.")).toBeVisible();
    await expect(name(page)).toHaveValue("Theirs");
    await expect(page).toHaveURL(baseURL + DRAFT);
  });

  test.describe(() => {
    test.use({ requestsFail: true });

    test("goes to the list when someone else deleted it", async ({ page, baseURL }) => {
      await page.goto(DRAFT);
      await name(page).fill("Mine");
      await byOther(page, "DELETE", "sales/SO-0033");
      await button(page, "Continue").click();
      await expect(page.getByText("This draft was deleted.")).toBeVisible();
      await expect(page).toHaveURL(`${baseURL}/sales`);
    });

    test("goes to the sale when someone else opened it", async ({ page, baseURL }) => {
      await page.goto(DRAFT);
      await name(page).fill("Mine");
      await byOther(page, "POST", "sales/SO-0033/publish", { version: 1 });
      await button(page, "Continue").click();
      await expect(page.getByText("This sale is already open.")).toBeVisible();
      await expect(page).toHaveURL(`${baseURL}/sales/SO-0033`);
    });

    test("stays, with everything typed, when the connection is lost", async ({ page, baseURL }) => {
      await page.goto(DRAFT);
      await name(page).fill("Mine");
      await page.route("**/api/v1/staff/sales/**", (route) => route.abort());
      await button(page, "Continue").click();
      await expect(page.getByText("We did not get an answer")).toBeVisible();
      await expect(name(page)).toHaveValue("Mine");
      await page.unrouteAll();
      await button(page, "Continue").click();
      await expect(page).toHaveURL(`${baseURL}/sales/SO-0033/edit/check`);
    });
  });
});

test.describe("when the provinces cannot be loaded", () => {
  test.use({ requestsFail: true });
  test("they can be tried again", async ({ page }) => {
    await page.route("**/api/v1/staff/provinces", (route) => route.fulfill({ status: 400, json: { code: "INVALID_INPUT" } }));
    await page.goto(DRAFT);
    await expect(button(page, "Try again")).toBeVisible();
    await expect(button(page, "Continue")).toHaveCount(0);
    await page.unrouteAll();
    await button(page, "Try again").click();
    await expect(name(page)).toBeVisible();
  });
});
