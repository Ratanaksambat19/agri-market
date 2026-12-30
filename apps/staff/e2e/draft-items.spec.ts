import type { Page } from "@playwright/test";
import { button, expect, load, test } from "./fixtures";

// STAFF-3. What comes after this screen is another task, so these tests look at the address and at what is kept or sent.

test.use({ person: "distributor" });

const DRAFT = "/sales/SO-0033/edit/items";
const box = (page: Page, name: string) => page.getByRole("checkbox", { name });
const kg = (page: Page, name: string) => page.getByRole("textbox", { name: `${name} in kg` });
const search = (page: Page) => page.getByRole("searchbox", { name: "Search items" });

/** The items of the new sale, which step 2 reads. */
const kept = (page: Page) =>
  page.evaluate(() => (JSON.parse(sessionStorage.getItem("agri-new-sale") ?? "{}").state?.items ?? null) as unknown);

/** What is sent to the draft. */
function changesOf(page: Page) {
  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() === "PATCH" && request.url().includes("/staff/sales/")) sent.push(request.postDataJSON());
  });
  return sent;
}

/** Someone else changes something. */
async function byOther(page: Page, method: "PATCH" | "POST" | "DELETE", path: string, data?: object) {
  const answer = await page.request.fetch(`/api/v1/staff/${path}`, { method, data, headers: { Authorization: "Bearer distributor-sen-sok" } });
  expect(answer.ok(), path).toBe(true);
}

test("counts the chosen items live, and keeps them for step 2", async ({ page, baseURL }) => {
  await page.goto("/sales/new");
  await expect(button(page, "Choose at least 1 item")).toBeDisabled();
  await box(page, "Long beans").check();
  await expect(button(page, "Continue, 1 item, 40 kg")).toBeEnabled();
  for (const name of ["Morning glory", "Cucumber", "Eggplant", "Pumpkin"]) await box(page, name).check();
  await button(page, "Continue, 5 items, 300 kg").click();
  await expect(page).toHaveURL(`${baseURL}/sales/new/details`);
  expect(await kept(page)).toHaveLength(5);
  expect(await kept(page)).toContainEqual({ itemId: "it_3", offeredKg: 80 });

  await page.goto("/sales/new");
  await expect(button(page, "Continue, 5 items, 300 kg")).toBeEnabled();
  await expect(box(page, "Tomato")).not.toBeChecked();
});

test("a number ticks its row, and 0 or nothing unticks it", async ({ page }) => {
  await page.goto("/sales/new");
  await kg(page, "Tomato").fill("12");
  await expect(box(page, "Tomato")).toBeChecked();
  await kg(page, "Tomato").fill("0");
  await expect(box(page, "Tomato")).not.toBeChecked();
  await kg(page, "Tomato").fill("7");
  await expect(button(page, "Continue, 1 item, 7 kg")).toBeEnabled();
  await kg(page, "Tomato").fill("");
  await expect(box(page, "Tomato")).not.toBeChecked();
  await expect(button(page, "Choose at least 1 item")).toBeDisabled();
  // A ticked row needs a number.
  await box(page, "Tomato").check();
  await expect(kg(page, "Tomato")).toHaveValue("45");
  // Only digits, and not more than fit.
  await kg(page, "Tomato").click();
  await page.keyboard.type("a3b5");
  await expect(kg(page, "Tomato")).toHaveValue("35");
  await kg(page, "Tomato").fill("123456");
  await expect(button(page, "Continue, 1 item, 9999 kg")).toBeEnabled();
  // Unticking keeps the number.
  await kg(page, "Tomato").fill("35");
  await box(page, "Tomato").uncheck();
  await expect(kg(page, "Tomato")).toHaveValue("35");
});

test("a ticked item can get its own price for this sale", async ({ page, baseURL }) => {
  const price = page.getByRole("textbox", { name: "Tomato price per kg" });
  await page.goto("/sales/new");
  await expect(price).toHaveCount(0);
  await box(page, "Tomato").check();
  await expect(price).toHaveValue("4,000");
  await price.fill("");
  await expect(page.getByText("Enter a price", { exact: true })).toBeVisible();
  await expect(button(page, "Enter every price")).toBeDisabled();
  await price.fill("3500");
  await expect(page.getByText("Usually 4,000 ៛")).toBeVisible();
  await box(page, "Pumpkin").check();
  // The usual price is not sent. Then the sale follows the item.
  await expect.poll(() => kept(page)).toEqual([{ itemId: "it_6", offeredKg: 45, pricePerKg: 3500 }, { itemId: "it_5", offeredKg: 70 }]);
  await page.reload();
  await expect(price).toHaveValue("3,500");

  await button(page, "Continue, 2 items, 115 kg").click();
  await page.getByLabel("Name buyers will see").fill("Own price");
  await page.getByLabel("Goods from province").selectOption("kampong_thom");
  await button(page, "Continue").click();
  await expect(page).toHaveURL(/\/edit\/check$/);
  const main = page.getByRole("main");
  await expect(main.getByText("3,500 ៛/kg")).toBeVisible();
  await expect(main.getByText("3,500 ៛/គីឡូ")).toBeVisible();
  const number = page.url().split("/").at(-3);

  // In the draft the price can go back to the usual one.
  await page.goto(`/sales/${number}/edit/items`);
  await expect(price).toHaveValue("3,500");
  await price.fill("4000");
  await button(page, "Continue, 2 items, 115 kg").click();
  await expect(page).toHaveURL(`${baseURL}/sales/${number}/edit/details`);
  await page.goto(`/sales/${number}/edit/items`);
  await expect(price).toHaveValue("4,000");
});

test("searching hides rows, but keeps their ticks and numbers", async ({ page }) => {
  await page.goto("/sales/new");
  await kg(page, "Cucumber").fill("25");
  await search(page).fill("bean");
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await expect(button(page, "Continue, 1 item, 25 kg")).toBeEnabled();
  await box(page, "Long beans").check();
  await search(page).fill("ត្រសក់");
  await expect(box(page, "Cucumber")).toBeChecked();
  await expect(kg(page, "Cucumber")).toHaveValue("25");
  await search(page).fill("nothing like this");
  await expect(page.getByText("No items match your search")).toBeVisible();
  await button(page, "Clear search").click();
  await expect(page.getByRole("checkbox")).toHaveCount(6);
  await expect(button(page, "Continue, 2 items, 65 kg")).toBeEnabled();
});

for (const path of ["/sales/new", DRAFT]) {
  test(`${path}: coming back from the new item form keeps everything typed so far`, async ({ page, baseURL }) => {
    await page.goto(path);
    await kg(page, "Pumpkin").fill("33");
    await kg(page, "Tomato").fill("21");
    await box(page, "Tomato").uncheck();
    await page.getByRole("link", { name: "Add an item" }).click();
    await expect(page).toHaveURL(`${baseURL}/items/new?return=${path}`);
    await page.goBack();
    await expect(page).toHaveURL(`${baseURL}${path}`);
    await expect(kg(page, "Pumpkin")).toHaveValue("33");
    await expect(box(page, "Pumpkin")).toBeChecked();
    await expect(kg(page, "Tomato")).toHaveValue("21");
    await expect(box(page, "Tomato")).not.toBeChecked();
  });
}

test("a hidden item does not show, and is not kept", async ({ page }) => {
  await page.goto("/sales/new");
  await box(page, "Tomato").check();
  await box(page, "Pumpkin").check();
  await byOther(page, "PATCH", "items/it_6", { hidden: true });
  await page.reload();
  await expect(box(page, "Pumpkin")).toBeChecked();
  await expect(box(page, "Tomato")).toHaveCount(0);
  await button(page, "Continue, 1 item, 70 kg").click();
  await expect.poll(() => kept(page)).toEqual([{ itemId: "it_5", offeredKg: 70 }]);
});

test("without items it offers to add one", async ({ page }) => {
  await load(page, "empty");
  await page.goto("/sales/new");
  await expect(page.getByRole("heading", { name: "No items yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add an item" })).toHaveAttribute("href", "/items/new?return=/sales/new");
  await expect(button(page, /Continue|Choose/)).toHaveCount(0);
});

test.describe("in a draft", () => {
  test("saves the items once, and opens step 2", async ({ page, baseURL }) => {
    const sent = changesOf(page);
    await page.goto(DRAFT);
    await expect(box(page, "Long beans")).toBeChecked();
    await kg(page, "Long beans").fill("55");
    await box(page, "Tomato").check();
    await button(page, "Continue, 2 items, 100 kg").dblclick();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033/edit/details`);
    expect(sent).toHaveLength(1);
    expect((sent[0] as { items: unknown[] }).items).toHaveLength(2);
    await page.goto(DRAFT);
    await expect(kg(page, "Long beans")).toHaveValue("55");
    expect(await kept(page)).toBeNull();
  });

  test("sends nothing when nothing changed", async ({ page, baseURL }) => {
    const sent = changesOf(page);
    await page.goto(DRAFT);
    await button(page, "Continue, 1 item, 40 kg").click();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033/edit/details`);
    expect(sent).toEqual([]);
  });

  test("says that a hidden item must be taken out", async ({ page }) => {
    await byOther(page, "PATCH", "items/it_2", { hidden: true });
    await page.goto(DRAFT);
    const notice = page.getByText("A ticked item is hidden.");
    await expect(notice).toBeVisible();
    await expect(page.getByText("Hidden from the list")).toBeVisible();
    await box(page, "Long beans").uncheck();
    await expect(notice).toHaveCount(0);
  });

  test("shows the new version when someone else changed it", async ({ page, baseURL }) => {
    const sent = changesOf(page);
    await page.goto(DRAFT);
    await box(page, "Tomato").check();
    await byOther(page, "PATCH", "sales/SO-0033", { items: [{ itemId: "it_1", offeredKg: 11 }] });
    await button(page, /^Continue/).click();
    await expect(page.getByText("Someone else changed this draft.")).toBeVisible();
    await expect(page).toHaveURL(baseURL + DRAFT);
    await expect(button(page, "Continue, 1 item, 11 kg")).toBeEnabled();
    await expect(box(page, "Tomato")).not.toBeChecked();
    expect(sent).toEqual([]);
  });
});

test.describe("when a request fails", () => {
  test.use({ requestsFail: true });

  test("goes to the sale when someone else opened it", async ({ page, baseURL }) => {
    await page.goto(DRAFT);
    await box(page, "Tomato").check();
    await byOther(page, "POST", "sales/SO-0033/publish", { version: 1 });
    await button(page, /^Continue/).click();
    await expect(page.getByText("This sale is already open.")).toBeVisible();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033`);
  });

  test("goes to the list when someone else deleted the draft", async ({ page, baseURL }) => {
    await page.goto(DRAFT);
    await box(page, "Tomato").check();
    await byOther(page, "DELETE", "sales/SO-0033");
    await button(page, /^Continue/).click();
    await expect(page.getByText("This draft was deleted.")).toBeVisible();
    await expect(page).toHaveURL(`${baseURL}/sales`);
  });

  test("stays, with everything typed, when the connection is lost", async ({ page, baseURL }) => {
    await page.goto(DRAFT);
    await kg(page, "Tomato").fill("22");
    await page.route("**/api/v1/staff/sales/**", (route) => route.abort());
    await button(page, /^Continue/).click();
    await expect(page.getByText("We did not get an answer")).toBeVisible();
    await expect(page).toHaveURL(baseURL + DRAFT);
    await expect(kg(page, "Tomato")).toHaveValue("22");
    await page.unrouteAll();
    await button(page, "Continue, 2 items, 62 kg").click();
    await expect(page).toHaveURL(`${baseURL}/sales/SO-0033/edit/details`);
  });

  test("the list can be loaded again", async ({ page }) => {
    await page.route("**/api/v1/staff/items*", (route) => route.fulfill({ status: 400, json: { code: "INVALID_INPUT" } }));
    await page.goto("/sales/new");
    await expect(button(page, "Try again")).toBeVisible();
    await expect(button(page, /Choose/)).toHaveCount(0);
    await page.unrouteAll();
    await button(page, "Try again").click();
    await expect(box(page, "Tomato")).toBeVisible();
  });
});

test("the keyboard never hides the box being typed in", async ({ page }) => {
  // The keyboard covers this many px. See ui-12-keyboard-layout.spec.ts.
  const KEYBOARD = 336;
  await page.addInitScript(() => {
    const viewport = Object.assign(new EventTarget(), { covered: 0, offsetTop: 0, scale: 1 });
    Object.defineProperty(viewport, "height", { get: () => window.innerHeight - viewport.covered });
    Object.defineProperty(window, "visualViewport", { value: viewport });
  });
  for (let number = 1; number <= 5; number++) {
    await byOther(page, "POST", "items", { nameKm: `ទំនិញ ${number}`, nameEn: `Item ${number}`, pricePerKg: 1000, usualKg: 10 });
  }
  await page.goto("/sales/new");
  const boxes = page.getByRole("textbox", { name: /in kg$/ });
  await expect(boxes).toHaveCount(11);
  await boxes.first().tap();
  await page.evaluate((covered) => {
    Object.assign(window.visualViewport!, { covered }).dispatchEvent(new Event("resize"));
  }, KEYBOARD);
  for (let index = 0; index < 10; index++) {
    const field = boxes.nth(index);
    await expect(field).toBeFocused();
    await page.keyboard.type("5");
    await expect
      .poll(async () => {
        const [edge, bottom] = [await field.boundingBox(), await button(page, /^Continue/).boundingBox()];
        // Below the header of 61 px, and above the button, which is above the keyboard.
        return edge!.y > 61 && edge!.y + edge!.height < bottom!.y && bottom!.y + bottom!.height <= 844 - KEYBOARD;
      }, { message: `box ${index + 1}` })
      .toBe(true);
    // To the next number: past the price of this row and the checkbox of the next one.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
  }
  await expect(button(page, "Continue, 10 items, 50 kg")).toBeEnabled();
});

test.describe("someone who may not add items", () => {
  test("sees no way to add one", async ({ page }) => {
    await page.route("**/api/v1/staff/me", async (route) => {
      const answer = await route.fetch();
      const me = await answer.json();
      delete me.permissions["ITEMS.CREATE"];
      await route.fulfill({ response: answer, json: me });
    });
    await page.goto("/sales/new");
    await expect(box(page, "Tomato")).toBeVisible();
    await expect(page.getByRole("link", { name: "Add an item" })).toHaveCount(0);
  });
});
