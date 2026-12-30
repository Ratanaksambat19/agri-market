import type { Page } from "@playwright/test";
import { button, expect, noAccess, slowDown, test, title } from "./fixtures";

test.use({ person: "dropoff-sen-sok", scenario: "day2-finish" });

const PATH = "/deliveries/SO-0031/sen_sok/finish";
const API = "/api/v1/staff/deliveries/SO-0031/sen_sok";

const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const sheet = (page: Page) => page.getByRole("dialog");
const confirm = (page: Page) => sheet(page).getByRole("button", { name: "Yes, finish pickup" });
const toast = (page: Page, text: string) => page.locator(".toast").getByText(text, { exact: true });
const control = async (page: Page, path: string, data: object) => {
  expect((await page.request.post(`/__mock/${path}`, { data })).ok(), path).toBe(true);
};
/** What the server says, whatever the screen shows. */
const delivery = async (page: Page) =>
  (await page.request.get(API, { headers: { Authorization: "Bearer dropoff-sen-sok" } })).json();
const finishElsewhere = async (page: Page) =>
  expect((await page.request.post(`${API}/finish`, { headers: { Authorization: "Bearer dropoff-sen-sok" } })).ok()).toBe(true);

async function open(page: Page) {
  await page.goto(PATH);
  await expect(main(page)).toContainText("Money received");
}
async function ask(page: Page) {
  await button(page, "Finish pickup").click();
  await expect(sheet(page).getByRole("heading", { name: "Finish pickup?" })).toBeVisible();
}

test("shows the exact numbers, and who is left", async ({ page }) => {
  await open(page);
  await expect(title(page)).toHaveText("Finish pickup");
  await expect(main(page)).toContainText(/28 of 29 orders collected\s*117 packs/);
  await expect(page.getByRole("progressbar", { name: "28 of 29 orders collected" })).toHaveAttribute("aria-valuenow", "96");
  await expect(main(page)).toContainText(/Cash\s*214,000 ៛\s*KHQR\s*147,500 ៛\s*Total, cash and KHQR\s*361,500 ៛/);
  await expect(main(page)).toContainText(/1 order left\s*0136 Mealea\s*4 packs, 10,000 ៛\s*Not collected yet/);
  await expect(main(page).getByRole("link", { name: "Call the buyer, 0136 Mealea" })).toHaveAttribute("href", /^tel:\+?\d{8,}$/);
  await expect(main(page)).toContainText("the orders left are saved as “Not collected”");
});

test("asks first, says what happens, then finishes once and goes to the Delivery tab", async ({ page }) => {
  let sent = 0;
  page.on("request", (request) => void (request.method() === "POST" && request.url().endsWith("/finish") && sent++));
  await open(page);
  await ask(page);
  await expect(sheet(page)).toContainText("1 order is left. It will be saved as “Not collected”.");
  await expect(sheet(page)).toContainText("This cannot be undone.");
  await button(page, "Not yet").click();
  await expect(sheet(page)).toHaveCount(0);
  expect((await delivery(page)).status).toBe("ready_for_pickup");

  await ask(page);
  await slowDown(page, 600);
  await confirm(page).evaluate((one: HTMLButtonElement) => {
    for (let count = 0; count < 5; count++) one.click();
  });
  await expect(confirm(page)).toBeDisabled();
  await expect(toast(page, "Pickup finished")).toBeVisible();
  await expect(page).toHaveURL(/\/deliveries$/);
  expect(sent).toBe(1);
  expect(await delivery(page)).toMatchObject({ status: "finished", ordersCollected: 28 });
});

test("with no orders left, there is no list and no warning", async ({ page }) => {
  await control(page, "pay", { orderNumber: "0136", method: "CASH" });
  await open(page);
  await expect(main(page)).toContainText(/29 of 29 orders collected\s*121 packs/);
  await expect(main(page)).toContainText(/Cash\s*224,000 ៛\s*KHQR\s*147,500 ៛\s*Total, cash and KHQR\s*371,500 ៛/);
  await expect(main(page)).not.toContainText(/left|Not collected/);
  await expect(main(page).getByRole("link", { name: /Call/ })).toHaveCount(0);
  await ask(page);
  await expect(sheet(page)).toContainText("All orders are collected.");
  await expect(sheet(page)).not.toContainText("Not collected");
});

test("the sheet counts again, because a colleague may have handed over more", async ({ page }) => {
  await open(page);
  await control(page, "pay", { orderNumber: "0136" });
  await ask(page);
  await expect(sheet(page)).toContainText("All orders are collected.");
});

test.describe("when it does not work", () => {
  test.use({ requestsFail: true });

  test("INVALID_STATUS with finished means that it is done", async ({ page }) => {
    await open(page);
    await ask(page);
    await control(page, "next", { status: 409, code: "INVALID_STATUS", details: { status: "finished" }, method: "POST", path: `${API}/finish` });
    await confirm(page).click();
    await expect(toast(page, "This pickup is already finished")).toBeVisible();
    await expect(page).toHaveURL(/\/deliveries$/);
    await expect(sheet(page)).toHaveCount(0);
  });

  test("another status is not done", async ({ page }) => {
    await open(page);
    await ask(page);
    await control(page, "next", { status: 409, code: "INVALID_STATUS", details: { status: "packing" }, method: "POST", path: `${API}/finish` });
    await confirm(page).click();
    await expect(sheet(page).getByRole("alert")).toContainText("This could not be done");
    await expect(page).toHaveURL(new RegExp(`${PATH}$`));
  });

  test("a lost connection keeps the sheet, and trying again finishes it", async ({ page, context }) => {
    await open(page);
    await ask(page);
    await context.setOffline(true);
    await confirm(page).click();
    await expect(sheet(page).getByRole("alert")).toContainText("We did not get an answer");
    // An old message is gone when the sheet opens again.
    await button(page, "Not yet").click();
    await expect(sheet(page)).toHaveCount(0);
    await context.setOffline(false);
    await ask(page);
    await expect(sheet(page).getByRole("alert")).toHaveCount(0);
    await confirm(page).click();
    await expect(toast(page, "Pickup finished")).toBeVisible();
    expect((await delivery(page)).status).toBe("finished");
  });

  test("a retry that hears \"finished\" after a lost answer is a success", async ({ page }) => {
    await open(page);
    await ask(page);
    // Nothing else loads either, or the page would show the finished delivery by itself.
    await page.route("**/api/v1/staff/**", (route) => route.abort());
    await confirm(page).click();
    await expect(sheet(page).getByRole("alert")).toContainText("We did not get an answer");
    await page.route(`**${API}/finish`, (route) =>
      route.fulfill({ status: 409, json: { code: "INVALID_STATUS", details: { status: "finished" } } }));
    await confirm(page).click();
    await expect(toast(page, "Pickup finished")).toBeVisible();
    await expect(page).toHaveURL(/\/deliveries$/);
  });

  test("numbers that do not load can be loaded again, and nothing can be finished before", async ({ page }) => {
    await page.route(`**${API}/summary`, (route) => route.abort());
    await page.goto(PATH);
    await expect(main(page).getByRole("alert")).toContainText("The numbers did not load", { timeout: 15_000 });
    await expect(button(page, "Finish pickup")).toHaveCount(0);
    await page.unroute(`**${API}/summary`);
    await button(page, "Try again").click();
    await expect(main(page)).toContainText("361,500 ៛");
  });

  test("a refresh that fails keeps the numbers", async ({ page }) => {
    await open(page);
    await page.route(`**${API}/summary`, (route) => route.abort());
    await ask(page);
    await page.waitForTimeout(4000);
    await expect(sheet(page)).toContainText("1 order is left.");
    await expect(main(page)).toContainText("361,500 ៛");
  });

  test("a pickup that a colleague finished a moment ago says so", async ({ page }) => {
    // The page still has the delivery from before, so only the numbers are refused.
    const before = await delivery(page);
    await finishElsewhere(page);
    await page.route(`**${API}`, (route) => route.fulfill({ json: before }));
    await page.goto(PATH);
    await expect(page.getByRole("heading", { name: "This pickup is already finished" })).toBeVisible();
    await page.getByRole("link", { name: "Go to deliveries" }).click();
    await expect(page).toHaveURL(/\/deliveries$/);
  });
});

test.describe("someone who does not work at this point", () => {
  test.use({ person: "distributor" });
  test("cannot open it", async ({ page }) => {
    await page.goto(PATH);
    await expect(noAccess(page)).toBeVisible();
  });
});
