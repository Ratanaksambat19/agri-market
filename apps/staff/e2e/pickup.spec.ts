import type { Page } from "@playwright/test";
import { button, expect, load, test, title } from "./fixtures";

test.use({ person: "dropoff-sen-sok", scenario: "day2-pickup" });

const LIST = "/deliveries/SO-0031/sen_sok";
const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const rows = (page: Page) => main(page).getByRole("listitem");
const row = (page: Page, order: string) => rows(page).filter({ hasText: order });
const handOver = (page: Page, order: string) => row(page, order).getByRole("link", { name: /^Hand over/ });
const search = (page: Page) => main(page).getByRole("searchbox", { name: "Number or name" });
/** Two pages from the server need some time. */
const open = async (page: Page, count = 29) => {
  await page.goto(LIST);
  await expect(rows(page)).toHaveCount(count);
};
/** Someone takes the payment, here or at another phone. */
async function pay(page: Page, orderNumber: string, method = "CASH") {
  expect((await page.request.post("/__mock/pay", { data: { orderNumber, method } })).ok()).toBe(true);
}
const isList = (url: URL) => url.pathname.endsWith("/SO-0031/sen_sok/orders");

test("shows who has not come yet first, then the paid ones, newest first", async ({ page }) => {
  await open(page);
  await expect(title(page)).toHaveText("Mixed vegetables");
  await expect(page.getByRole("banner").filter({ visible: true })).toContainText("SO-0031, Sen Sok");
  await expect(main(page)).toContainText("Ready for pickup");
  await expect(main(page)).toContainText("12 of 29 collected");
  await expect(row(page, "0147 Dara")).toContainText("5 packs, 15,500 ៛");
  await expect(handOver(page, "0147")).toBeVisible();
  await expect(row(page, "0113 Samphors")).toHaveText(/6 packs, .* ៛, CashPaid$/);
  await expect(row(page, "0125 Monika")).toHaveText(/5 packs, .* ៛, KHQRPaid$/);

  const texts = await rows(page).allTextContents();
  const numbers = texts.map((text) => text.slice(0, 4));
  const paid = texts.map((text) => text.endsWith("Paid"));
  expect(paid).toEqual([...Array(17).fill(false), ...Array(12).fill(true)]);
  expect(numbers.slice(0, 17)).toEqual(numbers.slice(0, 17).toSorted());
  // When each of them came is in the sample data: 13:36, 13:34, 13:30.
  expect(numbers.slice(17, 20)).toEqual(["0157", "0092", "0125"]);
});

test("finds an order by a part of its number or by name", async ({ page }) => {
  await open(page);
  await search(page).fill("147");
  await expect(rows(page)).toHaveText([/^0147 Dara/]);
  await search(page).fill("  DARA ");
  await expect(rows(page)).toHaveText([/^0147 Dara/]);
  // The search does not change how many have come.
  await expect(main(page)).toContainText("12 of 29 collected");
  await search(page).fill("nobody");
  await expect(page.getByRole("heading", { name: "No orders match your search" })).toBeVisible();
  await main(page).getByRole("button", { name: "Clear search" }).last().click();
  await expect(rows(page)).toHaveCount(29);
});

test("says which message was not delivered, with a link to call, until the buyer has come", async ({ page }) => {
  await open(page);
  await expect(main(page).getByText("Message not delivered")).toHaveCount(1);
  await expect(row(page, "0136 Mealea")).toContainText("Message not delivered");
  await expect(row(page, "0136 Mealea").getByRole("link", { name: "Call Mealea" })).toHaveAttribute("href", /^tel:\+?\d{8,15}$/);
  await expect(main(page).getByRole("link", { name: /^Call/ })).toHaveCount(1);
  await pay(page, "0136");
  await page.reload();
  await expect(row(page, "0136 Mealea")).toContainText("Paid");
  await expect(main(page).getByText("Message not delivered")).toHaveCount(0);
});

test("is up to date after a handover, without pulling", async ({ page }) => {
  await open(page);
  const loaded = page.waitForResponse("**/orders/0143/handover");
  await handOver(page, "0143").click();
  await expect(page).toHaveURL(/\/handover\/sen_sok\/0143$/);
  // Before that, the server would only say that it is paid.
  await loaded;
  await pay(page, "0143", "KHQR");
  await page.goBack();
  // Sooner than the list refreshes by itself.
  await expect(main(page)).toContainText("13 of 29 collected", { timeout: 5000 });
  await expect(row(page, "0143 Thida")).toHaveText(/, KHQRPaid$/);
  await expect(rows(page).nth(16)).toContainText("0143 Thida");
});

test("is at the same place, with the same search, after a handover", async ({ page }) => {
  await open(page);
  await search(page).fill("a");
  const count = await rows(page).count();
  await main(page).evaluate((area) => area.scrollTo(0, 400));
  await expect(handOver(page, "0143")).toBeInViewport();
  await handOver(page, "0143").click();
  await expect(page).toHaveURL(/\/handover\/sen_sok\/0143$/);
  await page.waitForTimeout(1500);
  await page.goBack();
  await expect(search(page)).toHaveValue("a");
  await expect(rows(page)).toHaveCount(count);
  expect(await main(page).evaluate((area) => area.scrollTop)).toBeCloseTo(400, -1);
});

test("a handover by someone else does not move the rows on the screen", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await main(page).evaluate((area) => area.scrollTo(0, 500));
  const next = handOver(page, "0147");
  const before = (await next.boundingBox())!;
  await pay(page, "0095");
  await pay(page, "0136");
  await expect(main(page)).toContainText("14 of 29 collected", { timeout: 20_000 });
  expect((await next.boundingBox())!.y).toBeCloseTo(before.y, 0);
});

test("a tap on an order shows its goods, from every sale, and another tap hides them", async ({ page }) => {
  await open(page);
  const order = row(page, "0147 Dara");
  const toggle = order.getByRole("button", { name: /^0147 Dara/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(order).not.toContainText("Morning glory");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(order.getByRole("heading")).toHaveText(["Mixed vegetables", "Cucumber and pumpkin"]);
  await expect(order).toContainText(/Morning glory\s*2 packs/);
  await expect(order).toContainText(/Pumpkin\s*2 packs/);
  await toggle.click();
  await expect(order).not.toContainText("Morning glory");
});

test.describe("goods of a collected order", () => {
  test("drop-off staff cannot open it, because the server gives them no goods", async ({ page }) => {
    await open(page);
    await expect(row(page, "0147 Dara").getByRole("button")).toHaveCount(1);
    await expect(row(page, "0113 Samphors").getByRole("button")).toHaveCount(0);
  });

  test.describe("for a distributor", () => {
    test.use({ person: "distributor-sen-sok" });

    test("a tap shows them", async ({ page }) => {
      await open(page);
      const order = row(page, "0113 Samphors");
      await expect(order).toContainText("6 packs");
      await order.getByRole("button", { name: /^0113 Samphors/ }).click();
      const lines = order.getByRole("listitem");
      await expect(lines).not.toHaveCount(0);
      const packs = (await lines.allTextContents()).map((text) => Number(/(\d+) packs?$/.exec(text)![1]));
      expect(packs.reduce((sum, one) => sum + one, 0)).toBe(6);
    });
  });
});

test("an open order does not make the list jump when it refreshes", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await main(page).evaluate((area) => area.scrollTo(0, 300));
  const toggle = row(page, "0143 Thida").getByRole("button", { name: /^0143/ });
  await toggle.click();
  await expect(row(page, "0143 Thida").getByRole("listitem")).not.toHaveCount(0);
  // The open order is behind the header now, and only what is below it is on the screen.
  await main(page).evaluate((area) => {
    const opened = area.querySelector("[aria-expanded=true]")!.closest("li")!;
    area.scrollTop += opened.getBoundingClientRect().bottom - area.getBoundingClientRect().top - 20;
  });
  const next = handOver(page, "0147");
  const before = (await next.boundingBox())!;
  await pay(page, "0095");
  await expect(main(page)).toContainText("13 of 29 collected", { timeout: 20_000 });
  expect((await next.boundingBox())!.y).toBeCloseTo(before.y, 0);
});

test("pulling down loads the list again", async ({ page }) => {
  await open(page);
  await pay(page, "0147");
  await page.evaluate(() => {
    const target = [...document.querySelectorAll("main")].at(-1)!.querySelector("ul")!;
    const send = (type: string, y: number) => {
      const touch = new Touch({ identifier: 1, target, clientX: 200, clientY: y });
      const touches = type === "touchend" ? [] : [touch];
      target.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches, changedTouches: [touch] }));
    };
    send("touchstart", 300);
    for (let y = 310; y <= 450; y += 20) send("touchmove", y);
    send("touchend", 450);
  });
  await expect(main(page)).toContainText("13 of 29 collected", { timeout: 5000 });
});

test("opens the scanner, and the page to finish", async ({ page }) => {
  await open(page);
  await button(page, "Scan").click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Scan buyer code" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "Finish pickup" }).click();
  await expect(page).toHaveURL(`${LIST}/finish`);
});

test("shows its own sale when an order has goods from two", async ({ page }) => {
  await load(page, "day2");
  await page.goto("/deliveries/SO-0032/sen_sok");
  await expect(row(page, "0147 Dara")).toContainText("3 packs, 6,800 ៛");
});

test("says so when there are no orders", async ({ page }) => {
  await page.route(isList, (route) => route.fulfill({ json: { orders: [], nextCursor: null } }));
  await page.goto(LIST);
  await expect(page.getByRole("heading", { name: "No orders" })).toBeVisible();
});

test.describe("when requests fail", () => {
  test.use({ requestsFail: true });

  test("scanning works without the list, which can be tried again and survives a failed refresh", async ({ page }) => {
    test.setTimeout(60_000);
    const refuse = () => page.route(isList, (route) => route.fulfill({ status: 400, json: { code: "INVALID_INPUT" } }));
    await refuse();
    await page.goto(LIST);
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
    await expect(main(page)).toContainText("12 of 29 collected");
    await expect(button(page, "Scan")).toBeEnabled();
    await page.unrouteAll();
    await button(page, "Try again").click();
    await expect(rows(page)).toHaveCount(29);

    const failed = page.waitForResponse((response) => response.status() === 400, { timeout: 20_000 });
    await refuse();
    await failed;
    await page.waitForTimeout(300);
    await expect(rows(page)).toHaveCount(29);
  });
});
