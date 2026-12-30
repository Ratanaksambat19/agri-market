import type { Page } from "@playwright/test";
import { button, expect, slowDown, test, title } from "./fixtures";

const PAGE = "/deliveries/SO-0031/sen_sok";
const API = "/api/v1/staff/deliveries/SO-0031/sen_sok";

const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const box = (page: Page) => main(page).getByRole("textbox", { name: "Packs counted" });
const arrived = (page: Page) => page.getByRole("button", { name: "Arrived", exact: true });
const sheet = (page: Page) => page.getByRole("dialog");
const confirm = (page: Page) => sheet(page).getByRole("button", { name: "Arrived, send messages" });
const tryAgain = (page: Page) => sheet(page).getByRole("button", { name: "Try again" });
const message = (page: Page, text: string) => expect(page.getByRole("status").getByText(text)).toBeVisible();

/** Every time the app sends Arrived. */
function countSent(page: Page) {
  const sent: unknown[] = [];
  page.on("request", (request) => void (request.url().endsWith("/arrive") && sent.push(request.postDataJSON())));
  return sent;
}
/** Another phone. */
const arriveAs = async (page: Page, person: string, receivedPacks: number) => {
  const answer = await page.request.post(`${API}/arrive`, { headers: { Authorization: `Bearer ${person}` }, data: { receivedPacks } });
  expect(answer.ok()).toBe(true);
};
const saved = async (page: Page) => (await page.request.get(API, { headers: { Authorization: "Bearer viewer" } })).json();
/** Messages to one of the buyers that the goods are ready. */
const messages = async (page: Page) => {
  const all: unknown = await (await page.request.get("/__mock/bot?buyer=dara")).json();
  return JSON.stringify(all).split('"ready"').length - 1;
};
/** The page is the pickup list now, whatever that looks like. */
const isPickupList = async (page: Page, baseURL?: string) => {
  await expect(box(page)).toHaveCount(0);
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(`${baseURL}${PAGE}`);
};

async function count(page: Page, packs: string) {
  await page.goto(PAGE);
  await box(page).fill(packs);
  await arrived(page).click();
  await expect(sheet(page).getByRole("heading", { name: "Have the goods arrived?" })).toBeVisible();
}

test.use({ person: "dropoff-sen-sok", scenario: "day2" });

test("starts empty, and asks before it sends anything", async ({ page }) => {
  const sent = countSent(page);
  await page.goto(PAGE);
  await expect(title(page)).toHaveText("Mixed vegetables");
  await expect(main(page)).toContainText("121 packs expected");
  await expect(main(page)).toContainText(/Morning glory\s*\d+ packs/);
  await expect(box(page)).toHaveValue("");
  await expect(arrived(page)).toBeDisabled();
  await box(page).fill("121");
  await arrived(page).click();
  await expect(sheet(page)).toContainText(/Packs received\s*121 of 121 packs\s*Will get a message\s*29 buyers/);
  await expect(sheet(page)).toContainText("cannot be taken back");
  await button(page, "Not yet").click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(box(page)).toHaveValue("121");
  await box(page).fill("");
  await expect(arrived(page)).toBeDisabled();
  expect(sent).toEqual([]);
  expect((await saved(page)).status).toBe("waiting_goods");
});

test("0 packs is not Arrived, because buyers would be told that their goods are here", async ({ page }) => {
  await page.goto(PAGE);
  await box(page).fill("0");
  await expect(main(page).getByRole("alert")).toContainText("do not press Arrived");
  await expect(arrived(page)).toBeDisabled();
  await box(page).fill("1");
  await expect(arrived(page)).toBeEnabled();
});

test("says how many packs are short or extra, and staff can go on", async ({ page, baseURL }) => {
  await page.goto(PAGE);
  const warning = main(page).getByRole("alert");
  await box(page).fill("119");
  await expect(warning).toContainText("2 packs short");
  await box(page).fill("124");
  await expect(warning).toContainText("3 packs extra");
  await box(page).fill("121");
  await expect(warning).toHaveCount(0);
  await box(page).fill("120");
  await arrived(page).click();
  await expect(sheet(page)).toContainText(/120 of 121 packs\s*1 pack short/);
  await confirm(page).click();
  await message(page, "Arrived. 29 buyers were messaged");
  await isPickupList(page, baseURL);
  expect(await saved(page)).toMatchObject({ status: "ready_for_pickup", receivedPacks: 120, arrivedBy: "Sophea" });
});

test("does not say that packs are short while someone still types", async ({ page }) => {
  await page.goto(PAGE);
  await box(page).pressSequentially("121", { delay: 150 });
  await expect(box(page)).toHaveValue("121");
  // Longer than the wait for the end of the typing.
  await page.waitForTimeout(700);
  await expect(main(page).getByRole("alert")).toHaveCount(0);
});

test("many quick taps send once, and nobody can press again before the pickup list is there", async ({ page, baseURL }) => {
  const sent = countSent(page);
  await count(page, "121");
  // The page can only change when this answer comes.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let answers = 0;
  await page.route(`**${API}`, async (route) => {
    // The first one is for the name of who confirmed.
    if (++answers > 1) await held;
    await route.continue();
  });
  await slowDown(page, 400);
  await confirm(page).evaluate((one: HTMLButtonElement) => {
    for (let taps = 0; taps < 5; taps++) one.click();
  });
  await expect(confirm(page)).toBeDisabled();
  await expect(button(page, "Not yet")).toBeDisabled();
  await message(page, "29 buyers were messaged");
  await expect(sheet(page)).toHaveCount(0);
  await expect(arrived(page)).toBeDisabled();
  release();
  await isPickupList(page, baseURL);
  expect(sent).toEqual([{ receivedPacks: 121 }]);
});

test("someone else was first: says who, and not that buyers were messaged", async ({ page, baseURL }) => {
  await count(page, "121");
  await arriveAs(page, "dropoff-both", 118);
  await confirm(page).click();
  await message(page, "Already marked Arrived by Chenda");
  await expect(page.getByText("were messaged")).toHaveCount(0);
  await isPickupList(page, baseURL);
  expect((await saved(page)).receivedPacks).toBe(118);
});

test("someone else is first while this person still counts: says who", async ({ page, baseURL }) => {
  test.setTimeout(45_000);
  await count(page, "121");
  await arriveAs(page, "dropoff-both", 118);
  // The delivery loads again every 15 seconds.
  await expect(page.getByRole("status").getByText("Already marked Arrived by Chenda")).toBeVisible({ timeout: 20_000 });
  await isPickupList(page, baseURL);
});

test("an earlier count of this person stays, and the message says so", async ({ page, baseURL }) => {
  await count(page, "121");
  await arriveAs(page, "dropoff-sen-sok", 12);
  await confirm(page).click();
  await message(page, "12 packs were saved before. Your new count was not saved.");
  await isPickupList(page, baseURL);
});

test.describe("when the connection is lost", () => {
  test.use({ requestsFail: true });

  test("before it is saved: says so, and trying again is safe", async ({ page, context, baseURL }) => {
    await count(page, "121");
    await context.setOffline(true);
    await confirm(page).click();
    await expect(sheet(page)).toContainText("Not saved yet");
    await expect(tryAgain(page)).toBeEnabled();
    // It still says so after the sheet closes.
    await button(page, "Not yet").click();
    await expect(sheet(page)).toHaveCount(0);
    await expect(page.getByRole("alert").filter({ hasText: "Not saved yet" })).toBeVisible();
    await expect(box(page)).toHaveValue("121");
    await context.setOffline(false);
    await arrived(page).click();
    await tryAgain(page).click();
    await message(page, "29 buyers were messaged");
    await isPickupList(page, baseURL);
    expect((await saved(page)).receivedPacks).toBe(121);
  });

  test("after it was saved: finds out by itself, and sends once", async ({ page, baseURL }) => {
    const sent = countSent(page);
    await count(page, "121");
    await page.route("**/arrive", async (route) => {
      await route.fetch();
      await route.abort();
    });
    await confirm(page).click();
    await message(page, "29 buyers were messaged");
    await isPickupList(page, baseURL);
    expect(sent).toHaveLength(1);
  });

  /** The count is saved, but this phone hears nothing any more. */
  async function loseEverything(page: Page) {
    await page.route("**/arrive", async (route) => {
      await route.fetch();
      await route.abort();
    });
    await page.route(`**${API}`, (route) => route.abort());
    await confirm(page).click();
    await expect(sheet(page)).toContainText("Not saved yet", { timeout: 15_000 });
  }

  test("nobody can tell whether it was saved: trying again sends buyers no second message", async ({ page, baseURL }) => {
    await count(page, "121");
    const before = await messages(page);
    await loseEverything(page);
    expect(await messages(page)).toBe(before + 1);
    await page.unrouteAll();
    await tryAgain(page).click();
    await message(page, "29 buyers were messaged");
    await isPickupList(page, baseURL);
    expect(await messages(page)).toBe(before + 1);
  });

  test("nobody can tell whether it was saved: the app says so by itself when the signal is back", async ({ page, baseURL }) => {
    test.setTimeout(60_000);
    const sent = countSent(page);
    await count(page, "121");
    await loseEverything(page);
    await page.unrouteAll();
    await expect(page.getByRole("status").getByText("Arrived. 29 buyers were messaged")).toBeVisible({ timeout: 25_000 });
    await isPickupList(page, baseURL);
    expect(sent).toHaveLength(1);
  });

  test("another refusal says what to do", async ({ page }) => {
    await count(page, "121");
    await page.request.post("/__mock/next", { data: { status: 400, code: "INVALID_INPUT", path: `${API}/arrive`, method: "POST" } });
    await confirm(page).click();
    await expect(sheet(page)).toHaveCount(0);
    await expect(page.getByRole("alert").filter({ hasText: "could not be marked Arrived" })).toBeVisible();
    await expect(arrived(page)).toBeEnabled();
  });
});

for (const person of ["viewer", "distributor"] as const) {
  test.describe(() => {
    test.use({ person });
    test(`${person} sees what is expected, and nothing to press`, async ({ page }) => {
      await page.goto(PAGE);
      await expect(main(page)).toContainText("121 packs expected");
      await expect(main(page)).toContainText(/Morning glory\s*\d+ packs/);
      await expect(box(page)).toHaveCount(0);
      await expect(arrived(page)).toHaveCount(0);
      await expect(main(page)).not.toContainText("press Arrived");
    });
  });
}
