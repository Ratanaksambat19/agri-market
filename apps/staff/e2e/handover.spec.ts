import type { Page, Route } from "@playwright/test";
import { button, expect, load, slowDown, test, title } from "./fixtures";

test.use({ person: "dropoff-sen-sok", scenario: "day2-pickup" });

const ORDER = "/handover/sen_sok/0147";
const API = "/api/v1/staff/points/sen_sok/orders/0147/handover";
const LIST = /\/deliveries\/SO-003[12]\/sen_sok$/;
const EVERYTHING = "**/api/v1/staff/**";

const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const method = (page: Page, name: "Cash" | "KHQR") => page.getByRole("radio", { name });
/** Taps go to the label. */
const choose = (page: Page, name: "Cash" | "KHQR") => main(page).getByText(name, { exact: true }).click();
const received = (page: Page) => button(page, /^Received .* and handed over$/);
const warning = (page: Page, text: string | RegExp) => page.getByRole("alert").filter({ hasText: text });
const toast = (page: Page, text: string) => page.locator(".toast").getByText(text);
const control = async (page: Page, path: string, data: object) => {
  expect((await page.request.post(`/__mock/${path}`, { data })).ok(), path).toBe(true);
};
const arrive = (page: Page) => control(page, "arrive", { saleNumber: "SO-0031", pointId: "sen_sok" });
/** The next payment is refused. */
const refuse = (page: Page, status: number, code: string, details?: object) =>
  control(page, "next", { status, code, details, method: "POST", path: API });

/** What the server has saved, whatever the screen says: each payment for this order, oldest first. */
async function payments(page: Page): Promise<[string, number][]> {
  const messages: { type: string; orderNumber: string; method: string; amount: number }[] = await (await page.request.get("/__mock/bot?buyer=dara")).json();
  return messages.filter(({ type, orderNumber }) => type === "paid" && orderNumber === "0147").map(({ method, amount }) => [method, amount]);
}

/** Every payment that the app sends from now on. */
function countSent(page: Page) {
  const sent: { key: string; body: unknown }[] = [];
  page.on("request", (request) => {
    if (request.method() !== "POST" || !request.url().endsWith(API)) return;
    sent.push({ key: request.headers()["idempotency-key"], body: request.postDataJSON() });
  });
  return sent;
}

async function open(page: Page) {
  await page.goto(ORDER);
  await expect(main(page)).toContainText("Amount to collect");
}

/** Leaves the screen and opens the same order again. Next.js keeps the screen in between. */
async function openAgain(page: Page) {
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/deliveries/);
  await expect(main(page)).not.toContainText("Amount to collect");
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${ORDER}$`));
}

/** The connection goes. With `arrives`, the server still gets the payment, but nothing comes back. */
async function cut(page: Page, { arrives }: { arrives: boolean }) {
  await page.route(EVERYTHING, async (route: Route) => {
    if (arrives && route.request().method() === "POST") await route.fetch();
    await route.abort();
  });
}
const connect = (page: Page) => page.unroute(EVERYTHING);

test("shows what to collect and what to give, and nothing is chosen", async ({ page }) => {
  await open(page);
  await expect(main(page)).toContainText("0147 Dara");
  await expect(main(page)).toContainText(/Amount to collect\s*22,300 ៛\s*8 packs, from 2 sales/);
  await expect(main(page)).toContainText(/Mixed vegetables\s*15,500 ៛\s*Morning glory\s*2 packs\s*Long beans\s*1 pack\s*Cucumber\s*2 packs/);
  await expect(main(page)).toContainText(/Cucumber and pumpkin\s*6,800 ៛\s*Cucumber\s*1 pack\s*Pumpkin\s*2 packs/);
  await expect(main(page)).not.toContainText("Not here yet");
  await expect(method(page, "Cash")).not.toBeChecked();
  await expect(method(page, "KHQR")).not.toBeChecked();
  await expect(button(page, "Choose how they paid")).toBeDisabled();
});

test("takes a KHQR payment, and goes back to the list", async ({ page }) => {
  const sent = countSent(page);
  await open(page);
  await choose(page, "Cash");
  await expect(received(page)).toHaveText("Received cash and handed over");
  await expect(page.getByText("Check that the money has arrived")).toHaveCount(0);
  await choose(page, "KHQR");
  await expect(page.getByText("Check that the money has arrived")).toBeVisible();
  await expect(received(page)).toHaveText("Received KHQR and handed over");
  await received(page).click();
  await expect(page).toHaveURL(LIST);
  await expect(toast(page, "0147 paid, 22,300 ៛")).toBeVisible();
  expect(sent.map(({ body }) => body)).toEqual([{ method: "KHQR", partIds: [expect.any(String), expect.any(String)], expectedAmount: 22_300 }]);
  expect(await payments(page)).toEqual([["KHQR", 22_300]]);
});

test("on a small phone, the amount, the choice and the button show without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await open(page);
  for (const part of [main(page).getByText("22,300 ៛"), main(page).getByText("Cash"), button(page, "Choose how they paid")]) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }
});

test("quick taps send one payment, and until the answer it says to wait", async ({ page }) => {
  const sent = countSent(page);
  await open(page);
  await choose(page, "Cash");
  await slowDown(page, 800);
  await received(page).evaluate((one: HTMLButtonElement) => {
    for (let count = 0; count < 5; count++) one.click();
  });
  await expect(button(page, "Saving. Do not hand over yet")).toBeDisabled();
  await expect(method(page, "KHQR")).toBeDisabled();
  await expect(button(page, "Scan another code")).toBeDisabled();
  await expect(toast(page, "0147 paid, 22,300 ៛")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(await payments(page)).toEqual([["CASH", 22_300]]);
});

test("an order that is opened again has no method", async ({ page }) => {
  await open(page);
  await choose(page, "Cash");
  await expect(received(page)).toBeEnabled();
  await openAgain(page);
  await expect(main(page)).toContainText("22,300 ៛");
  await expect(method(page, "Cash")).not.toBeChecked();
  await expect(button(page, "Choose how they paid")).toBeDisabled();
});

test("someone who leaves before the answer is told to look in the list", async ({ page }) => {
  await open(page);
  await choose(page, "Cash");
  await slowDown(page, 1500);
  await received(page).click();
  await expect(button(page, "Saving. Do not hand over yet")).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(LIST);
  await expect(toast(page, "0147 is still being saved.")).toBeVisible();
  await expect.poll(() => payments(page)).toEqual([["CASH", 22_300]]);
  // The answer to the old screen moves nobody.
  await page.waitForTimeout(2000);
  await expect(page).toHaveURL(LIST);
});

test("goods that are still to come stand apart, and are not in the amount", async ({ page }) => {
  await load(page, "day2");
  await open(page);
  await expect(main(page)).toContainText(/6,800 ៛\s*3 packs, from 1 sale/);
  await expect(main(page)).toContainText(/Pumpkin\s*2 packs\s*Not here yet\. Paid for later\.\s*Mixed vegetables\s*15,500 ៛/);
});

test("Scan another code opens the scanner", async ({ page }) => {
  await open(page);
  await button(page, "Scan another code").click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("a new amount while the screen is open takes the method away", async ({ page }) => {
  await load(page, "day2");
  await open(page);
  await choose(page, "Cash");
  await arrive(page);
  // The app looks again when the person comes back to it.
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));
  await expect(warning(page, "The amount has changed")).toBeVisible();
  await expect(main(page)).toContainText(/22,300 ៛\s*8 packs/);
  await expect(method(page, "Cash")).not.toBeChecked();
  await expect(button(page, "Choose how they paid")).toBeDisabled();
});

test.describe("when it does not work", () => {
  test.use({ requestsFail: true });

  test.describe("without an answer", () => {
    test("Try again after the payment was saved records nothing new", async ({ page }) => {
      const sent = countSent(page);
      await open(page);
      await choose(page, "Cash");
      await cut(page, { arrives: true });
      await received(page).click();
      await expect(warning(page, "Not saved yet. Do not hand over the goods.")).toBeVisible();
      await expect(page).toHaveURL(new RegExp(ORDER));
      await expect(method(page, "Cash")).toBeChecked();
      await expect(page.getByRole("link", { name: "Go to the pickup list" })).toBeVisible();
      await connect(page);
      await button(page, "Try again").click();
      await expect(toast(page, "0147 paid, 22,300 ៛")).toBeVisible();
      await expect(page).toHaveURL(LIST);
      expect(await payments(page)).toEqual([["CASH", 22_300]]);
      expect(new Set(sent.map(({ key }) => key)).size).toBe(1);
    });

    test("Try again after the payment never arrived records one", async ({ page }) => {
      await open(page);
      await choose(page, "KHQR");
      await cut(page, { arrives: false });
      await received(page).click();
      await expect(warning(page, "Not saved yet. Do not hand over the goods.")).toBeVisible();
      expect(await payments(page)).toEqual([]);
      await connect(page);
      await button(page, "Try again").click();
      await expect(page).toHaveURL(LIST);
      expect(await payments(page)).toEqual([["KHQR", 22_300]]);
    });

    test("only the answer to the payment gets lost: it finds the payment by itself", async ({ page }) => {
      await open(page);
      await choose(page, "Cash");
      await page.route(`**${API}`, async (route) => {
        await route.fetch();
        await route.abort();
      }, { times: 1 });
      await received(page).click();
      await expect(toast(page, "0147 paid, 22,300 ៛")).toBeVisible();
      expect(await payments(page)).toEqual([["CASH", 22_300]]);
    });

    test("says which method was saved when the person chose another one for the next try", async ({ page }) => {
      await open(page);
      await choose(page, "Cash");
      await cut(page, { arrives: true });
      await received(page).click();
      await expect(warning(page, "Not saved yet")).toBeVisible();
      await choose(page, "KHQR");
      await connect(page);
      await button(page, "Try again").click();
      await expect(toast(page, "0147 was already saved as cash, 22,300 ៛")).toBeVisible();
      expect(await payments(page)).toEqual([["CASH", 22_300]]);
    });

    test("a phone without a signal sends nothing, and says so", async ({ page, context }) => {
      await open(page);
      await choose(page, "Cash");
      await context.setOffline(true);
      await received(page).click();
      await expect(warning(page, "Not saved yet. Do not hand over the goods.")).toBeVisible();
      await context.setOffline(false);
      await button(page, "Try again").click();
      await expect(page).toHaveURL(LIST);
      expect(await payments(page)).toEqual([["CASH", 22_300]]);
    });

    test("a broken server in between is not a success", async ({ page }) => {
      await open(page);
      await choose(page, "Cash");
      await page.route(EVERYTHING, (route) => route.fulfill({ status: 502, body: "<html>" }));
      await received(page).click();
      await expect(warning(page, "Not saved yet. Do not hand over the goods.")).toBeVisible();
      await expect(page.locator(".toast")).toHaveCount(0);
    });

    test("a reload after the payment was saved does not ask for the money again", async ({ page }) => {
      await open(page);
      await choose(page, "Cash");
      await cut(page, { arrives: true });
      await received(page).click();
      await expect(warning(page, "Not saved yet")).toBeVisible();
      await connect(page);
      await page.reload();
      await expect(warning(page, "Already paid and collected at")).toBeVisible();
      await expect(method(page, "Cash")).toHaveCount(0);
      expect(await payments(page)).toEqual([["CASH", 22_300]]);
    });

    test("a reload while the payment is on its way records one", async ({ page }) => {
      await open(page);
      await choose(page, "Cash");
      // The server gets it, and is slow to answer.
      await slowDown(page, 3000);
      const arrived = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith(API));
      await received(page).click();
      await arrived;
      await expect.poll(() => payments(page)).toHaveLength(1);
      await slowDown(page, 0);
      await page.reload();
      await expect(warning(page, "Already paid and collected at")).toBeVisible();
      expect(await payments(page)).toEqual([["CASH", 22_300]]);
    });

    test("a screen from before the payment cannot take it a second time", async ({ page }) => {
      await open(page);
      await choose(page, "KHQR");
      await cut(page, { arrives: false });
      await received(page).click();
      await expect(warning(page, "Not saved yet")).toBeVisible();
      await connect(page);
      await page.reload();
      // Nothing was saved, so it starts again, without the old method.
      await expect(button(page, "Choose how they paid")).toBeDisabled();
      await control(page, "pay", { orderNumber: "0147" });
      await choose(page, "KHQR");
      await received(page).click();
      await expect(warning(page, "Already paid and collected at")).toBeVisible();
      expect(await payments(page)).toEqual([["CASH", 22_300]]);
    });

    test("opened again after a payment that was saved, while other goods are still to come", async ({ page }) => {
      await load(page, "day2");
      await open(page);
      await choose(page, "Cash");
      await cut(page, { arrives: true });
      await received(page).click();
      await expect(warning(page, "Not saved yet")).toBeVisible();
      await connect(page);
      await openAgain(page);
      const message = warning(page, "Already paid and collected at");
      await expect(message).toContainText("Payment taken by Sophea");
      await expect(message).toContainText("The rest of this order has not arrived yet.");
      expect(await payments(page)).toEqual([["CASH", 6_800]]);
    });
  });

  test.describe("AMOUNT_CHANGED", () => {
    test("shows the new amount, and asks for the method again", async ({ page }) => {
      await load(page, "day2");
      await open(page);
      await choose(page, "Cash");
      await arrive(page);
      await received(page).click();
      await expect(warning(page, "The amount has changed")).toBeInViewport();
      await expect(main(page)).toContainText(/Amount to collect\s*22,300 ៛\s*8 packs, from 2 sales/);
      await expect(method(page, "Cash")).not.toBeChecked();
      await expect(button(page, "Choose how they paid")).toBeDisabled();
      expect(await payments(page)).toEqual([]);
      await choose(page, "KHQR");
      await received(page).click();
      await expect(toast(page, "0147 paid, 22,300 ៛")).toBeVisible();
      expect(await payments(page)).toEqual([["KHQR", 22_300]]);
    });

    test("says what was taken already, when an earlier payment was saved after all", async ({ page }) => {
      await load(page, "day2");
      await open(page);
      await choose(page, "Cash");
      await cut(page, { arrives: true });
      await received(page).click();
      await expect(warning(page, "Not saved yet")).toBeVisible();
      await arrive(page);
      await connect(page);
      await openAgain(page);
      await expect(main(page)).toContainText(/Amount to collect\s*15,500 ៛/);
      await choose(page, "KHQR");
      await received(page).click();
      const message = warning(page, "6,800 ៛ was already taken in cash");
      await expect(message).toContainText("The new amount is only for the new goods.");
      await expect(method(page, "KHQR")).not.toBeChecked();
      expect(await payments(page)).toEqual([["CASH", 6_800]]);
      await choose(page, "KHQR");
      await received(page).click();
      await expect(toast(page, "0147 paid, 15,500 ៛")).toBeVisible();
      expect(await payments(page)).toEqual([["CASH", 6_800], ["KHQR", 15_500]]);
    });

    test("does not call the old amount new when the new one did not load", async ({ page }) => {
      await load(page, "day2");
      await open(page);
      await choose(page, "Cash");
      await arrive(page);
      await page.route(`**${API}`, (route) => (route.request().method() === "GET" ? route.abort() : route.continue()));
      await received(page).click();
      await expect(warning(page, "The new amount could not be loaded. Do not take money yet.")).toBeVisible({ timeout: 15_000 });
      await expect(method(page, "Cash")).toBeDisabled();
      await page.unroute(`**${API}`);
      await button(page, "Try again").click();
      await expect(main(page)).toContainText(/Amount to collect\s*22,300 ៛/);
      await expect(button(page, "Choose how they paid")).toBeDisabled();
    });
  });

  test("ALREADY_PAID says when and by whom, with a way back to the list", async ({ page }) => {
    await open(page);
    await choose(page, "Cash");
    await control(page, "pay", { orderNumber: "0147" });
    await received(page).click();
    const message = warning(page, /Already paid and collected at \d\d:\d\d/);
    await expect(message).toContainText("Payment taken by Sokunthea");
    await expect(message).not.toContainText("The rest");
    await expect(button(page, "Scan another code")).toBeVisible();
    await page.getByRole("link", { name: "Go to the pickup list" }).click();
    await expect(page).toHaveURL(LIST);
    expect(await payments(page)).toEqual([["CASH", 22_300]]);
  });

  test("ALREADY_PAID also says when more goods are still to come", async ({ page }) => {
    await load(page, "day2");
    await open(page);
    await choose(page, "Cash");
    await control(page, "pay", { orderNumber: "0147" });
    await received(page).click();
    await expect(warning(page, "Already paid and collected at")).toContainText("The rest of this order has not arrived yet.");
  });

  const refusals: [code: string, status: number, details: object | undefined, text: string][] = [
    ["NOT_READY", 409, undefined, "The goods have not arrived yet"],
    ["WRONG_POINT", 409, { point: { id: "phnom_penh", name: "Another point" } }, "This order is for Another point"],
    ["PICKUP_FINISHED", 409, undefined, "Pickup has finished for this order"],
    ["NOT_FOUND", 404, undefined, "We cannot find this order"],
  ];
  for (const [code, status, details, text] of refusals) {
    test(`${code} after paying says why, and nothing can be paid`, async ({ page }) => {
      await open(page);
      await choose(page, "Cash");
      await refuse(page, status, code, details);
      await received(page).click();
      await expect(warning(page, text)).toBeVisible();
      await expect(method(page, "Cash")).toHaveCount(0);
      await expect(received(page)).toHaveCount(0);
      await page.getByRole("link", { name: "Go to the pickup list" }).click();
      await expect(page).toHaveURL(LIST);
      expect(await payments(page)).toEqual([]);
    });

    test(`${code} when the order is opened says why`, async ({ page }) => {
      await page.route(`**${API}`, (route) => route.fulfill({ status, json: { code, details } }));
      await page.goto(ORDER);
      await expect(warning(page, text)).toBeVisible();
      await expect(title(page)).toHaveText("Hand over goods");
      await page.getByRole("link", { name: "Go to deliveries" }).click();
      await expect(page).toHaveURL(/\/deliveries$/);
    });
  }

  test("any other refusal is not a payment either", async ({ page }) => {
    await open(page);
    await choose(page, "Cash");
    await refuse(page, 400, "INVALID_INPUT");
    await received(page).click();
    await expect(warning(page, "Not saved yet. Do not hand over the goods.")).toContainText("This could not be done");
    await button(page, "Try again").click();
    await expect(page).toHaveURL(LIST);
    expect(await payments(page)).toEqual([["CASH", 22_300]]);
  });

  test("an order that does not load says not to hand over anything", async ({ page }) => {
    await page.route(`**${API}`, (route) => route.abort());
    await page.goto(ORDER);
    await expect(warning(page, "This order did not load")).toContainText("Do not hand over the goods", { timeout: 15_000 });
    await page.unroute(`**${API}`);
    await button(page, "Try again").click();
    await expect(main(page)).toContainText("22,300 ៛");
    await expect(page.getByText("This order did not load")).toHaveCount(0);
  });
});
