import type { Page } from "@playwright/test";
import type { BasketChange, BuyerOrder } from "@agri/api";
import { button, chooseFiveKg, expect, failNext, fillSampleBasket, openSale, test } from "./fixtures";

// BUYER-5

const SAMPLE = { "SO-0031": { si_1: 2, si_2: 1, si_3: 2 }, "SO-0032": { si_7: 1, si_8: 2 } };
const ORDERS = "**/api/v1/buyer/orders";
const ORDER_PAGE = /\/orders\/\d{4}\?placed=1$/;
const EARLIER_ORDER_PAGE = /\/orders\/\d{4}\?placed=1&earlier=(goods)?$/;

async function openBasket(page: Page, goods: object = SAMPLE) {
  await page.addInitScript((goods) => {
    if (!localStorage.getItem("agri-basket-v3")) localStorage.setItem("agri-basket-v3", JSON.stringify({ state: goods, version: 0 }));
  }, goods);
  await page.goto("/basket");
  await expect(page.getByLabel("Phone number")).toBeVisible();
}

/** Every order of this buyer that the mock API really has, and how often the app sent one. */
async function watchOrders(page: Page) {
  let token = "";
  const sent = { count: 0, keys: new Set<string>() };
  page.on("request", (request) => {
    token = request.headers()["authorization"] ?? token;
    if (request.method() !== "POST" || !request.url().endsWith("/buyer/orders")) return;
    sent.count++;
    sent.keys.add(request.headers()["idempotency-key"]);
  });
  const all = async () => {
    const answer = await page.context().request.get("/api/v1/buyer/orders", { headers: { Authorization: token } });
    expect(answer.ok()).toBe(true);
    return ((await answer.json()) as { orders: BuyerOrder[] }).orders;
  };
  return { sent, all };
}

/** The server gets the request and does it, but the phone never hears the answer. */
async function loseAnswers(page: Page, times: number) {
  let left = times;
  await page.route(ORDERS, async (route) => {
    if (route.request().method() !== "POST" || left-- <= 0) return route.continue();
    await route.fetch();
    await route.abort();
  });
}

const refuse = (page: Page, changes: BasketChange[]) =>
  page.context().request.post("/__mock/next", {
    data: { status: 409, code: "BASKET_CHANGED", details: { changes }, method: "POST", path: "/api/v1/buyer/orders" },
  });

test("BUYER-5: needs a point and a phone number, and keeps them", async ({ page }) => {
  await openBasket(page);
  const phone = page.getByLabel("Phone number");
  // Filled in from Dara's profile.
  await expect(phone).toHaveValue("012 345 678");
  await phone.fill("12");
  await button(page, "Order 22,300 ៛").click();
  await expect(page.getByText("Enter a phone number with 8 to 15 digits")).toBeInViewport();
  await expect(phone).toBeFocused();
  await expect(page).toHaveURL(/\/basket$/);

  const saved = page.waitForResponse((answer) => answer.request().postDataJSON()?.phone === "+85512345679");
  await phone.fill("+855 12 345 679");
  await expect(page.getByText("Enter a phone number with 8 to 15 digits")).toHaveCount(0);
  await phone.blur();
  await saved;
  await page.getByLabel("National Bank of Cambodia (Wat Phnom)").check();
  await expect(phone).toHaveValue("012 345 679");

  await page.reload();
  await expect(page.getByLabel("National Bank of Cambodia (Wat Phnom)")).toBeChecked();
  await expect(phone).toHaveValue("012 345 679");
});

test("the name comes from Telegram, can be changed, and then stays", async ({ page }) => {
  await openBasket(page);
  const orders = await watchOrders(page);
  const name = page.getByLabel("Name");
  await expect(name).toHaveValue("Dara");
  await name.fill("  ");
  await button(page, "Order 22,300 ៛").click();
  await expect(page.getByText("Enter your name")).toBeInViewport();
  await expect(name).toBeFocused();
  expect(orders.sent.count).toBe(0);

  await name.fill("Sok Dara");
  await expect(page.getByText("Enter your name")).toHaveCount(0);
  // The tap on the button is also what leaves the field.
  await button(page, "Order 22,300 ៛").click();
  await expect(page).toHaveURL(ORDER_PAGE);
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "Sok Dara" })).toBeVisible();
});

test.describe("a server that does not take a name yet", () => {
  test.use({ expectedProblem: /400/ });
  test("the order is placed all the same, and the typed name stays on screen until then", async ({ page }) => {
    await openBasket(page);
    await page.route("**/api/v1/buyer/me", (route) =>
      route.request().postDataJSON()?.name ? route.fulfill({ status: 400, json: { code: "INVALID_INPUT" } }) : route.fallback(),
    );
    const name = page.getByLabel("Name");
    await name.fill("Sok Dara");
    await name.blur();
    await page.waitForTimeout(500);
    await expect(name).toHaveValue("Sok Dara");
    await button(page, "Order 22,300 ៛").click();
    await expect(page).toHaveURL(ORDER_PAGE);
  });
});

test("BUYER-5: a new buyer sees both errors, and goes to the first one", async ({ page }) => {
  await page.route("**/api/v1/buyer/{session,me}", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    Object.assign(json.buyer ?? json, { phone: null, defaultPointId: null });
    await route.fulfill({ response, json });
  });
  await openBasket(page);
  const orders = await watchOrders(page);
  await button(page, "Order 22,300 ៛").click();
  await expect(page.getByText("Choose a pickup point")).toBeInViewport();
  await expect(page.getByText("Enter a phone number with 8 to 15 digits")).toBeAttached();
  await expect(page.getByLabel("National Bank of Cambodia (Sen Sok)")).toBeFocused();
  expect(orders.sent.count).toBe(0);
});

test("BUYER-5: an order empties the basket, and Back does not return to it", async ({ page }) => {
  await page.goto("/sales");
  await openSale(page);
  await chooseFiveKg(page);
  await page.getByLabel("National Bank of Cambodia (Sen Sok)").check();
  await page.getByLabel("Phone number").fill("012 345 678");
  // Every text that the page shows until the order is open.
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (/Your basket is empty|sold out/.test(document.body.innerText)) document.documentElement.dataset.flashed = "yes";
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await button(page, "Order 15,500 ៛").click();
  await expect(page).toHaveURL(ORDER_PAGE);
  await expect(page.getByText("Pay 15,500 ៛ on pickup")).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.locator("html[data-flashed]")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/sales$/);
  await page.goto("/basket");
  await expect(page.getByText("Your basket is empty")).toBeVisible();
});

test("BUYER-5: buying the last goods never says that they are sold out", async ({ page }) => {
  await page.context().request.post("/__mock/delay", { data: { ms: 300 } });
  await page.goto("/sales/SO-0032");
  const text = await page.getByText(/^\d+ kg left$/).last().textContent();
  await openBasket(page, { "SO-0032": { si_8: Number.parseInt(text!) } });
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (/sold out/.test(document.querySelector("main")!.innerText)) document.documentElement.dataset.flashed = "yes";
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await button(page, /^Order/).click();
  await expect(page).toHaveURL(ORDER_PAGE);
  await expect(page.locator("html[data-flashed]")).toHaveCount(0);
});

test("BUYER-5: two quick taps make one order", async ({ page }) => {
  await fillSampleBasket(page);
  const orders = await watchOrders(page);
  await page.reload();
  const order = button(page, "Order 22,300 ៛");
  await expect(order).toBeEnabled();
  const before = await orders.all();
  // Both in one go, before React can lock the button.
  await order.evaluate((element: HTMLButtonElement) => { element.click(); element.click(); });
  await expect(page).toHaveURL(ORDER_PAGE);
  expect(await orders.all()).toHaveLength(before.length + 1);
  expect(orders.sent.keys.size).toBe(1);

  // The next order is a new one, with a key of its own.
  await openSale(page, "SO-0032");
  await button(page, "Add 1 kg of Pumpkin").click();
  await button(page, /^Add to basket/).click();
  await button(page, "Order 2,100 ៛").click();
  await expect(page).toHaveURL(ORDER_PAGE);
  expect(await orders.all()).toHaveLength(before.length + 2);
  expect(orders.sent.keys.size).toBe(2);
});

test("BUYER-5: leaving while it is sent, and pressing Order again after, makes one order", async ({ page }) => {
  await openBasket(page);
  const orders = await watchOrders(page);
  await page.reload();
  await expect(button(page, "Order 22,300 ៛")).toBeEnabled();
  const before = await orders.all();
  await page.context().request.post("/__mock/delay", { data: { ms: 1500 } });
  const answer = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith("/buyer/orders"));
  await button(page, "Order 22,300 ៛").click();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/sales$/);
  await answer;
  await page.context().request.post("/__mock/delay", { data: { ms: 0 } });
  await page.getByRole("link", { name: /^Open basket/ }).click();
  // Within 2 seconds of the order, the app takes this for the same press, because clocks differ a little.
  await page.waitForTimeout(2500);
  await button(page, "Order 22,300 ៛").click();
  await expect(page).toHaveURL(EARLIER_ORDER_PAGE);
  await expect(page.getByText(/^You already placed this order at/)).toBeVisible();
  expect(await orders.all()).toHaveLength(before.length + 1);
});

test("BUYER-5: a closed sale in the basket is not in the order", async ({ page }) => {
  await page.context().request.post("/__mock/close-sale", { data: { saleNumber: "SO-0031" } });
  await openBasket(page);
  const orders = await watchOrders(page);
  await button(page, "Order 6,800 ៛").click();
  await expect(page).toHaveURL(ORDER_PAGE);
  await expect(page.getByText("6,800 ៛")).toBeVisible();
  expect(orders.sent.count).toBe(1);
});

test("BUYER-5: without an open sale there is nothing to order", async ({ page }) => {
  await page.context().request.post("/__mock/close-sale", { data: { saleNumber: "SO-0031" } });
  await page.addInitScript(() => localStorage.setItem("agri-basket-v3", JSON.stringify({ state: { "SO-0031": { si_1: 1 } }, version: 0 })));
  await page.goto("/basket");
  await expect(page.getByText("The goods from “Mixed vegetables” can no longer be ordered.")).toBeVisible();
  await expect(button(page, /^Order/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Add more goods" })).toBeVisible();
});

test("BUYER-5: goods that the server does not know are taken out", async ({ page }) => {
  await openBasket(page, { "SO-0031": { si_1: 2, si_999: 1 } });
  await expect(page.getByText("Some goods are no longer sold, so we took them out of your basket.")).toBeVisible();
  await button(page, "Order 6,000 ៛").click();
  await expect(page).toHaveURL(ORDER_PAGE);
});

test.describe("when the answer is lost", () => {
  test.use({ expectedProblem: /ERR_FAILED|ERR_INTERNET_DISCONNECTED/ });

  test("BUYER-5: pressing Order again gives the same order, not a second one", async ({ page }) => {
    await openBasket(page);
    const orders = await watchOrders(page);
    await page.reload();
    await expect(button(page, "Order 22,300 ៛")).toBeEnabled();
    const before = await orders.all();
    // The hook sends three times by itself.
    await loseAnswers(page, 3);
    await button(page, "Order 22,300 ៛").click();
    await expect(page.getByText("You will not get two orders.")).toBeVisible({ timeout: 10_000 });
    expect(await orders.all()).toHaveLength(before.length + 1);
    await expect(page).toHaveURL(/\/basket$/);
    await expect(button(page, "Change quantity, Pumpkin, 2 kg")).toBeDisabled();

    await button(page, "Order 22,300 ៛").click();
    await expect(page).toHaveURL(EARLIER_ORDER_PAGE);
    await expect(page.getByText(/^You already placed this order at \d\d:\d\d\.$/)).toBeVisible();
    const after = await orders.all();
    expect(after).toHaveLength(before.length + 1);
    expect(page.url()).toContain(after[0].number);
    expect(orders.sent.keys.size).toBe(1);
    expect(orders.sent.count).toBe(4);
  });

  test("BUYER-5: what the buyer changed after the lost answer is named", async ({ page }) => {
    await openBasket(page, { "SO-0032": { si_8: 2 } });
    const orders = await watchOrders(page);
    await loseAnswers(page, 3);
    await button(page, "Order 4,200 ៛").click();
    await expect(page.getByText("You will not get two orders.")).toBeVisible({ timeout: 10_000 });
    // Leaving frees the goods.
    await page.getByRole("link", { name: "Add more goods" }).click();
    await page.getByRole("link", { name: /^Open basket/ }).click();
    await button(page, "Change quantity, Pumpkin, 2 kg").click();
    await button(page, "Add 1 kg of Pumpkin").click();
    await button(page, "Order 6,300 ៛").click();
    await expect(page).toHaveURL(EARLIER_ORDER_PAGE);
    await expect(page.getByText(/You already placed this order at .* The goods you changed after that were not ordered\./)).toBeVisible();
    expect(orders.sent.keys.size).toBe(1);
  });

  test("BUYER-5: offline, the button says so at once and works again later", async ({ page, context }) => {
    await openBasket(page);
    const orders = await watchOrders(page);
    await context.setOffline(true);
    await button(page, "Order 22,300 ៛").click();
    await expect(page.getByText("You will not get two orders.")).toBeVisible();
    await context.setOffline(false);
    await button(page, "Order 22,300 ៛").click();
    await expect(page).toHaveURL(ORDER_PAGE);
    expect(orders.sent.keys.size).toBe(1);
  });
});

test.describe("when the server refuses", () => {
  test.use({ expectedProblem: /409|429|400/ });

  test("BUYER-5: sold out: shows what changed, and waits for another tap", async ({ page }) => {
    await openBasket(page);
    const orders = await watchOrders(page);
    await refuse(page, [{ reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0031", saleItemId: "si_1", wantedKg: 2, leftKg: 0 }]);
    await button(page, "Order 22,300 ៛").click();
    await expect(page.getByText("Morning glory from “Mixed vegetables” is sold out, so we took it out of your basket.")).toBeInViewport();
    await expect(page.getByText("Check your basket, then order again.")).toBeInViewport();
    await expect(button(page, "Order 16,300 ៛")).toBeEnabled();
    await page.waitForTimeout(4000);
    expect(orders.sent.count).toBe(1);
    await button(page, "Order 16,300 ៛").click();
    await expect(page).toHaveURL(ORDER_PAGE);
    expect(orders.sent.count).toBe(2);
  });

  test("BUYER-5: less left", async ({ page }) => {
    await openBasket(page);
    await refuse(page, [{ reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0032", saleItemId: "si_8", wantedKg: 2, leftKg: 1 }]);
    await button(page, "Order 22,300 ៛").click();
    await expect(page.getByText("Pumpkin from “Cucumber and pumpkin”: only 1 kg left. We lowered your choice from 2 kg.")).toBeInViewport();
    await expect(button(page, "Change quantity, Pumpkin, 1 kg")).toBeEnabled();
    await expect(button(page, "Order 20,200 ៛")).toBeEnabled();
  });

  test("BUYER-5: one sale closed, for real, just before the tap", async ({ page }) => {
    await openBasket(page);
    const orders = await watchOrders(page);
    await page.context().request.post("/__mock/close-sale", { data: { saleNumber: "SO-0031" } });
    await button(page, "Order 22,300 ៛").click();
    await expect(page.getByText(/“Mixed vegetables” closed at \d\d:\d\d, so we took its goods out of your basket\./)).toBeInViewport();
    await expect(page.getByText("The goods from other sales stay in your basket.")).toBeVisible();
    await button(page, "Order 6,800 ៛").click();
    await expect(page).toHaveURL(ORDER_PAGE);
    expect(orders.sent.count).toBe(2);
  });

  test("BUYER-5: sold out, less left and a sale closed, all together", async ({ page }) => {
    await openBasket(page);
    await refuse(page, [
      { reason: "SALE_CLOSED", saleNumber: "SO-0031" },
      { reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0032", saleItemId: "si_7", wantedKg: 1, leftKg: 0 },
      { reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0032", saleItemId: "si_8", wantedKg: 2, leftKg: 1 },
    ]);
    await button(page, "Order 22,300 ៛").click();
    const notice = page.getByRole("alert").filter({ hasText: "Your basket has changed" });
    await expect(notice).toContainText("“Mixed vegetables” closed at");
    await expect(notice).toContainText("Cucumber from “Cucumber and pumpkin” is sold out");
    await expect(notice).toContainText("only 1 kg left");
    await expect(button(page, "Order 2,100 ៛")).toBeEnabled();
  });

  test("BUYER-5: when nothing is left, the empty basket says why", async ({ page }) => {
    await openBasket(page, { "SO-0032": { si_8: 2 } });
    await refuse(page, [{ reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0032", saleItemId: "si_8", wantedKg: 2, leftKg: 0 }]);
    await button(page, "Order 4,200 ៛").click();
    await expect(page.getByText("Your basket is empty")).toBeVisible();
    await expect(page.getByText("Pumpkin from “Cucumber and pumpkin” is sold out")).toBeVisible();
  });

  test("BUYER-5: too many tries, and a phone number that the server refuses", async ({ page }) => {
    await openBasket(page);
    await failNext(page, 429, "TOO_MANY_REQUESTS");
    await button(page, "Order 22,300 ៛").click();
    await expect(page.getByText("Too many tries. Wait a minute, then press Order again.")).toBeVisible();
    await failNext(page, 400, "INVALID_INPUT", { fields: ["phone"] });
    await button(page, "Order 22,300 ៛").click();
    await expect(page.getByText("Enter a phone number with 8 to 15 digits")).toBeInViewport();
    await expect(page.getByLabel("Phone number")).toBeFocused();
    await button(page, "Order 22,300 ៛").click();
    await expect(page).toHaveURL(ORDER_PAGE);
  });
});
