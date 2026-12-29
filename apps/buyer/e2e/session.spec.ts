import { button, expect, failNext, signIn, telegramApp, test } from "./fixtures";

// BUYER-1. The tests that run check the shell's part: starting a session, and starting a new one.

test.describe("the first time", () => {
  test.use({ signedIn: false });

  test("the welcome screen comes first, then the sale from the link", async ({ page }) => {
    await page.goto("/?startapp=SO-0032");
    await expect(page).toHaveURL(/\/welcome\?next=/);
    await signIn(page);
    await expect(page).toHaveURL(/\/sales\/SO-0032$/);
    // From now on this phone skips the welcome screen.
    await page.goto("/orders");
    await expect(page.getByRole("link", { name: /0072/ })).toBeVisible();
    await expect(page).toHaveURL(/\/orders$/);
  });

  test.describe("on the second day", () => {
    test.use({ scenario: "day2" });

    test("the way back keeps what comes after the path", async ({ page, baseURL }) => {
      await page.goto("/orders/0147?placed=1");
      await expect(page).toHaveURL(/\/welcome\?next=/);
      await signIn(page);
      await expect(page).toHaveURL(`${baseURL}/orders/0147?placed=1`);
      await expect(page.getByRole("main")).toContainText("0147");
    });
  });

  test("a link cannot lead to another place", async ({ page, baseURL }) => {
    for (const next of ["https://example.com", "//example.com/sales?placed=1"]) {
      await page.goto(`/welcome?next=${encodeURIComponent(next)}`);
      await signIn(page);
      await expect(page).toHaveURL(`${baseURL}/sales`);
    }
  });

  test.describe("inside Telegram", () => {
    test.use({ telegram: telegramApp("ios") });

    test.fixme("BUYER-1: says so when the buyer refuses messages, and saves that", async ({ page }) => {
      await page.goto("/");
      const saved = page.waitForRequest((request) => request.method() === "PATCH" && request.url().endsWith("/buyer/me"));
      await signIn(page);
      expect((await saved).postDataJSON()).toEqual({ canMessage: false });
      await expect(page.getByText("Ready messages will not arrive.")).toBeVisible();
      await expect(page).toHaveURL(/\/sales\/SO-0032$/);
    });
  });
});

test.describe("in Telegram, but without its data", () => {
  // Telegram gives none when the app is opened from a keyboard button. A normal browser without the demo has none either.
  test.use({ telegram: telegramApp("ios").replace(/initData: ".*?"/, 'initData: ""') });

  test("the buyer is asked to open the app again, and nothing is sent", async ({ page }) => {
    let sent = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/v1/")) sent++;
    });
    await page.goto("/sales");
    await expect(page.getByText("Please open the app again from Telegram.")).toBeVisible();
    await button(page, "Try again").click();
    await expect(page.getByText("Please open the app again from Telegram.")).toBeVisible();
    await page.waitForTimeout(1000);
    expect(sent).toBe(0);
  });
});

test.describe("when the server refuses", () => {
  test.use({ expectedProblem: /401/ });

  test("an old token starts one new session, and the buyer notices nothing", async ({ page }) => {
    await page.goto("/sales");
    await expect(page.getByRole("link", { name: /Mixed vegetables/ })).toBeVisible();
    let sessions = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/buyer/session")) sessions++;
    });
    await failNext(page, 401, "NOT_SIGNED_IN");
    await page.getByRole("link", { name: /Mixed vegetables/ }).click();
    await expect(page.getByRole("heading", { name: "Morning glory" })).toBeVisible();
    await expect.poll(() => sessions).toBe(1);
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
  });

  for (const signedIn of [true, false]) {
    test.describe(signedIn ? "a returning buyer" : "a new buyer", () => {
      test.use({ signedIn });

      test("sees why, and Telegram's data is not sent again without a tap", async ({ page }) => {
        let sent = 0;
        await page.route("**/api/v1/buyer/session", (route) => {
          sent++;
          return route.fulfill({ status: 401, json: { code: "INVALID_TELEGRAM_DATA", message: "Too old", requestId: "req_1" } });
        });
        await page.goto("/orders");
        if (!signedIn) await signIn(page);
        await expect(page.getByText("Please open the app again from Telegram.")).toBeVisible();
        await page.waitForTimeout(1500);
        expect(sent).toBe(1);

        await button(page, "Try again").click();
        await expect.poll(() => sent).toBe(2);
        await expect(page.getByText("Please open the app again from Telegram.")).toBeVisible();

        await page.unroute("**/api/v1/buyer/session");
        await button(page, "Try again").click();
        await expect(page.getByRole("link", { name: /0072/ })).toBeVisible();
      });
    });
  }
});
