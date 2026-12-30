import type { Page } from "@playwright/test";
import { button, expect, noAccess, slowDown, test, title } from "./fixtures";

// Adding and editing an item. The list of items has its own tests, so this looks at the address and at the API.

const khmer = (page: Page) => page.getByLabel("Name in Khmer");
const english = (page: Page) => page.getByLabel("Name in English (optional)");
const price = (page: Page) => page.getByLabel("Price per kg (៛)");
const usual = (page: Page) => page.getByLabel("Usual amount (kg)");
const save = (page: Page) => button(page, /^Save( item)?$/);
const sheet = (page: Page) => page.getByRole("dialog", { name: "Leave without saving?" });
const path = (page: Page) => new URL(page.url()).pathname;

async function fill(page: Page, name = "ការ៉ុត") {
  await khmer(page).fill(name);
  await price(page).fill("1800");
  await usual(page).fill("25");
}

/** What the server has, newest first. */
async function items(page: Page) {
  const answer = await page.request.get("/api/v1/staff/items", { headers: { Authorization: "Bearer distributor" } });
  return (await answer.json()).items as Record<string, unknown>[];
}

/** The body of every request that changes something. */
function sent(page: Page) {
  const bodies: { method: string; path: string; body: unknown }[] = [];
  page.on("request", (request) => {
    if (request.method() === "GET" || !request.url().includes("/api/v1/")) return;
    const isPhoto = request.url().endsWith("/uploads");
    bodies.push({ method: request.method(), path: new URL(request.url()).pathname.replace("/api/v1/staff", ""), body: isPhoto ? "photo" : request.postDataJSON() });
  });
  return bodies;
}

/** A real picture, because the browser makes it smaller first. */
async function choosePhoto(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 60, height: 60 });
    const picture = canvas.getContext("2d")!;
    picture.fillStyle = "orange";
    picture.fillRect(0, 0, 60, 60);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.getByLabel("Add a photo").setInputFiles({ name: "carrot.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") });
}

/** Holds back the upload until the test lets it go. */
async function holdUpload(page: Page, answer: "continue" | "abort" = "continue") {
  let letGo = () => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  await page.route("**/staff/uploads", async (route) => {
    await held;
    await route[answer]();
  });
  return letGo;
}

test.use({ person: "distributor" });

test.describe("a new item", () => {
  test("saving an empty form shows every error and moves to the first one", async ({ page }) => {
    const requests = sent(page);
    await page.goto("/items/new");
    await expect(page.getByText("Created automatically")).toBeVisible();
    await save(page).click();
    await expect(page.getByText("Enter the name")).toBeVisible();
    await expect(page.getByText("Enter a number above 0")).toHaveCount(2);
    await expect(khmer(page)).toBeFocused();

    // A corrected field loses its error at once, and the next try moves to what is left.
    await khmer(page).fill("ការ៉ុត");
    await expect(page.getByText("Enter the name")).toHaveCount(0);
    await usual(page).fill("0");
    await save(page).click();
    await expect(price(page)).toBeFocused();
    await price(page).fill("1800");
    await save(page).click();
    await expect(usual(page)).toBeFocused();
    expect(requests).toEqual([]);
  });

  test("is saved with one name, and then the list is open", async ({ page }) => {
    const requests = sent(page);
    await page.goto("/items/new");
    await fill(page, " ការ៉ុត ");
    // Two quick taps make one item.
    await save(page).dblclick();
    await expect.poll(() => path(page)).toBe("/items");
    await expect(page.getByText("ការ៉ុត is saved")).toBeVisible();
    expect(requests).toEqual([{ method: "POST", path: "/items", body: { nameKm: "ការ៉ុត", nameEn: null, pricePerKg: 1800, usualKg: 25 } }]);
    expect((await items(page))[0]).toMatchObject({ code: "VEG-007", nameKm: "ការ៉ុត" });
  });

  test("save and add another starts an empty form in the name field", async ({ page }) => {
    await page.goto("/items/new");
    await fill(page);
    await english(page).fill("Carrot");
    await choosePhoto(page);
    await button(page, "Save and add another").click();
    await expect(page.getByText("Carrot is saved")).toBeVisible();
    await expect(khmer(page)).toBeFocused();
    for (const field of [khmer(page), english(page), price(page), usual(page)]) await expect(field).toHaveValue("");
    await expect(page.locator("[aria-invalid=true]")).toHaveCount(0);
    await expect(page.getByLabel("Add a photo")).toBeAttached();
    expect(path(page)).toBe("/items/new");

    await fill(page, "ខ្ទឹម");
    await save(page).click();
    await expect.poll(() => path(page)).toBe("/items");
    expect((await items(page)).slice(0, 2)).toMatchObject([
      { nameKm: "ខ្ទឹម", nameEn: null, photoKey: null },
      { nameKm: "ការ៉ុត", nameEn: "Carrot", photoKey: expect.any(String) },
    ]);
  });

  test("goes back to the page that opened it, and nowhere outside the app", async ({ page }) => {
    await page.goto("/items/new?return=/sales/new");
    await fill(page);
    await save(page).click();
    await expect.poll(() => path(page)).toBe("/sales/new");

    await page.goto("/items/new?return=//evil.example");
    await fill(page);
    await save(page).click();
    await expect.poll(() => path(page)).toBe("/items");
  });
});

test.describe("the photo", () => {
  test("saving waits for a photo that is still uploading", async ({ page }) => {
    const requests = sent(page);
    const letGo = await holdUpload(page);
    await page.goto("/items/new");
    await fill(page);
    await choosePhoto(page);
    await save(page).click();
    await expect(save(page)).toHaveAttribute("aria-busy", "true");
    await expect.poll(() => requests).toEqual([{ method: "POST", path: "/uploads", body: "photo" }]);
    await page.waitForTimeout(300);
    expect(requests).toHaveLength(1);
    expect(path(page)).toBe("/items/new");

    letGo();
    await expect.poll(() => path(page)).toBe("/items");
    expect(requests).toHaveLength(2);
    expect((await items(page))[0]).toMatchObject({ nameKm: "ការ៉ុត", photoKey: expect.any(String) });
  });

  test.describe(() => {
    test.use({ requestsFail: true });
    test("saving stops when the photo fails, and the person can go on without it", async ({ page }) => {
      const letGo = await holdUpload(page, "abort");
      await page.goto("/items/new");
      await fill(page);
      await choosePhoto(page);
      await save(page).click();
      letGo();
      await expect(button(page, "Try again")).toBeVisible();
      await expect(save(page)).toBeEnabled();
      expect(path(page)).toBe("/items/new");
      expect((await items(page))[0]).toMatchObject({ code: "VEG-006" });

      await save(page).click();
      await expect(page.getByText("ការ៉ុត is saved, but without the new photo")).toBeVisible();
      await expect.poll(() => path(page)).toBe("/items");
    });
  });
});

test.describe("an item that exists", () => {
  test("starts filled in, and sends only what changed", async ({ page }) => {
    const requests = sent(page);
    await page.goto("/items/it_1");
    await expect(khmer(page)).toHaveValue("ត្រកួន");
    await expect(english(page)).toHaveValue("Morning glory");
    await expect(price(page)).toHaveValue("3,000");
    await expect(usual(page)).toHaveValue("60");
    await expect(page.getByText("VEG-001")).toBeVisible();
    await expect(page.getByText("A new price does not change sales that are already open.")).toBeVisible();

    await price(page).fill("3200");
    await english(page).fill("");
    await page.getByRole("checkbox", { name: "Show in list" }).uncheck();
    await save(page).click();
    await expect.poll(() => path(page)).toBe("/items");
    expect(requests).toEqual([{ method: "PATCH", path: "/items/it_1", body: { nameEn: null, pricePerKg: 3200, hidden: true } }]);

    // Opened again, it shows what was saved.
    await page.goto("/items/it_1");
    await expect(price(page)).toHaveValue("3,200");
    await expect(page.getByRole("checkbox", { name: "Show in list" })).not.toBeChecked();
  });

  test("without a change nothing is sent", async ({ page }) => {
    const requests = sent(page);
    await page.goto("/items/it_2");
    await save(page).click();
    await expect.poll(() => path(page)).toBe("/items");
    expect(requests).toEqual([]);
  });

  test.describe(() => {
    test.use({ requestsFail: true });
    test("a lost connection keeps everything, and saving again works", async ({ page }) => {
      await page.goto("/items/it_1");
      await price(page).fill("3300");
      await page.route("**/staff/items/it_1", (route) => route.abort());
      await save(page).click();
      await expect(page.getByRole("alert").filter({ hasText: "this may not be saved yet" })).toBeVisible();
      await expect(price(page)).toHaveValue("3,300");
      await page.unrouteAll();
      await save(page).click();
      await expect.poll(() => path(page)).toBe("/items");
      expect((await items(page)).find(({ id }) => id === "it_1")).toMatchObject({ pricePerKg: 3300 });
    });
  });
});

test.describe("leaving with unsaved changes", () => {
  test("asks first, from the header and from the phone's back button", async ({ page }) => {
    await page.goto("/items");
    await page.locator('a[href="/items/new"]').click();
    await khmer(page).fill("ការ៉ុត");
    await page.getByRole("link", { name: "Back" }).click();
    await expect(sheet(page)).toBeVisible();
    await button(page, "Stay here").click();
    await expect(sheet(page)).toBeHidden();
    await expect(khmer(page)).toHaveValue("ការ៉ុត");

    await page.goBack();
    await expect(sheet(page)).toBeVisible();
    expect(path(page)).toBe("/items/new");
    await sheet(page).getByRole("button", { name: "Leave" }).click();
    await expect.poll(() => path(page)).toBe("/items");

    // The next new item starts empty.
    await page.locator('a[href="/items/new"]').click();
    await expect(khmer(page)).toHaveValue("");
    // Nothing to lose, so nothing to ask.
    await page.getByRole("link", { name: "Back" }).click();
    await expect.poll(() => path(page)).toBe("/items");
  });

  test("waits while the item is being saved", async ({ page }) => {
    await page.goto("/items/it_1");
    await price(page).fill("3100");
    await slowDown(page, 1500);
    await save(page).click();
    await page.getByRole("link", { name: "Back" }).click();
    await expect(sheet(page)).toBeHidden();
    expect(path(page)).toBe("/items/it_1");
    await expect.poll(() => path(page)).toBe("/items");
    await slowDown(page, 0);
  });
});

test.describe("someone who may only look", () => {
  test.use({ person: "viewer" });
  test("cannot open the form", async ({ page }) => {
    for (const address of ["/items/new", "/items/it_1"]) {
      await page.goto(address);
      await expect(title(page)).toBeVisible();
      await expect(noAccess(page)).toBeVisible();
    }
  });
});
