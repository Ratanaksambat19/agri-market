import type { Page } from "@playwright/test";
import { button, expect, slowDown, test } from "./fixtures";

test.use({ person: "distributor" });

const sheet = (page: Page) => page.getByRole("dialog");
const time = (page: Page, name: string) => sheet(page).getByRole("radio", { name });
/** Taps go to the label. */
const choose = (page: Page, name: string) => sheet(page).getByText(name, { exact: true }).click();
const save = (page: Page) => sheet(page).getByRole("button", { name: /^Save/ });
const control = (page: Page, path: string, data: object) => page.request.post(`/__mock/${path}`, { data });
/** What the server says, whatever the screen behind the sheet looks like. */
const closesAt = async (page: Page) => {
  const answer = await page.request.get("/api/v1/staff/sales/SO-0031", { headers: { Authorization: "Bearer distributor" } });
  return new Date(Date.parse((await answer.json()).closesAt) + 7 * 60 * 60_000).toISOString().slice(11, 16);
};

/** The button is on the open sale. */
async function openSheet(page: Page) {
  await page.goto("/sales/SO-0031");
  await button(page, /^Change (closing )?time$/).click();
  await expect(sheet(page).getByRole("heading", { name: "Change closing time" })).toBeVisible();
}

const offered = (page: Page) => sheet(page).getByRole("radio").evaluateAll((all) => all.map((one) => one.closest("label")!.textContent));

test("offers six times, and saves only another one", async ({ page }) => {
  await openSheet(page);
  expect(await offered(page)).toEqual(["12:00", "13:00", "14:00", "15:00", "16:00", "17:00"]);
  await expect(time(page, "15:00")).toBeChecked();
  await expect(save(page)).toHaveText("Save, closes 15:00");
  await expect(save(page)).toBeDisabled();
  await choose(page, "16:00");
  await expect(save(page)).toHaveText("Save, closes 16:00");
  await choose(page, "15:00");
  await expect(save(page)).toBeDisabled();
  await choose(page, "16:00");
  await save(page).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByText("The sale now closes at 16:00")).toBeVisible();
  expect(await closesAt(page)).toBe("16:00");
});

test("Cancel changes nothing, and the sheet starts again with the present time", async ({ page }) => {
  await openSheet(page);
  await choose(page, "17:00");
  await button(page, "Cancel").click();
  await expect(sheet(page)).toHaveCount(0);
  await button(page, /^Change (closing )?time$/).click();
  await expect(time(page, "15:00")).toBeChecked();
  expect(await closesAt(page)).toBe("15:00");
});

test("tapping quickly saves once", async ({ page }) => {
  let sent = 0;
  page.on("request", (request) => void (request.method() === "PATCH" && sent++));
  await openSheet(page);
  await choose(page, "14:00");
  await slowDown(page, 600);
  await save(page).evaluate((one: HTMLButtonElement) => {
    for (let count = 0; count < 5; count++) one.click();
  });
  await expect(save(page)).toBeDisabled();
  await expect(sheet(page)).toHaveCount(0);
  expect(sent).toBe(1);
});

test("at 13:30 it does not offer 12:00 or 13:00", async ({ page }) => {
  // The app believes the time of the server. The sample data starts at 11:40.
  const shift = 110 * 60_000;
  await page.route("**/api/v1/staff/**", async (route) => {
    const response = await route.fetch();
    const now = Date.parse(response.headers()["x-server-time"]);
    await route.fulfill({ response, headers: { ...response.headers(), "x-server-time": new Date(now + shift).toISOString() } });
  });
  await openSheet(page);
  expect(await offered(page)).toEqual(["14:00", "15:00", "16:00", "17:00", "18:00"]);
});

test.describe("when it cannot be saved", () => {
  test.use({ requestsFail: true });

  test("a sale that has just closed says so, and the sheet closes", async ({ page }) => {
    await openSheet(page);
    await choose(page, "16:00");
    await control(page, "close-sale", { saleNumber: "SO-0031" });
    await save(page).click();
    await expect(sheet(page)).toHaveCount(0);
    await expect(page.getByRole("status").getByText("This sale has just closed")).toBeVisible();
    // The closed screen is there now, and it has no such button.
    await expect(button(page, /^Change (closing )?time$/)).toHaveCount(0);
  });

  test("a time that passed in the meantime can be chosen again", async ({ page }) => {
    await openSheet(page);
    await choose(page, "12:00");
    await control(page, "next", { status: 400, code: "INVALID_INPUT", method: "PATCH" });
    await save(page).click();
    await expect(sheet(page).getByText("This time has passed. Choose a later one.")).toBeVisible();
    await choose(page, "13:00");
    await expect(sheet(page).getByText("This time has passed")).toHaveCount(0);
    await save(page).click();
    await expect(sheet(page)).toHaveCount(0);
    expect(await closesAt(page)).toBe("13:00");
  });

  test("a lost connection keeps the sheet and the choice", async ({ page, context }) => {
    await openSheet(page);
    await choose(page, "16:00");
    await context.setOffline(true);
    await save(page).click();
    await expect(sheet(page).getByText("We did not get an answer")).toBeVisible();
    await expect(time(page, "16:00")).toBeChecked();
    await context.setOffline(false);
    await save(page).click();
    await expect(sheet(page)).toHaveCount(0);
    expect(await closesAt(page)).toBe("16:00");
  });
});
