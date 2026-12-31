import type { Page } from "@playwright/test";
import { button, expect, failNext, pressInTelegram, signIn, telegramApp, test } from "./fixtures";

// BUYER-1. Other tasks build the screens that open after signing in, so these tests look at the address.

/** Follows a link inside the app, as the posts of the demo channel do. */
const follow = (page: Page, address: string) =>
  page.evaluate((to) => (window as unknown as { next: { router: { push(to: string): void } } }).next.router.push(to), address);

/** Telegram's script and the session each take a second, as with a weak signal. */
async function slowStart(page: Page, telegram: string) {
  const wait = () => new Promise((resolve) => setTimeout(resolve, 1000));
  await page.route("https://telegram.org/**", async (route) => {
    await wait();
    await route.fulfill({ contentType: "text/javascript", body: telegram });
  });
  await page.route("**/api/v1/buyer/session", async (route) => {
    await wait();
    await route.continue();
  });
}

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

    test("says so when the buyer refuses messages, and saves that", async ({ page }) => {
      await page.goto("/");
      const saved = page.waitForRequest((request) => request.method() === "PATCH" && request.url().endsWith("/buyer/me"));
      await signIn(page);
      expect((await saved).postDataJSON()).toEqual({ canMessage: false });
      await expect(page.getByText("Ready messages will not arrive.")).toBeVisible();
      await expect(page).toHaveURL(/\/sales\/SO-0032$/);
    });

    test("opens the sale from the post, also when everything starts slowly", async ({ page }) => {
      await slowStart(page, telegramApp("ios"));
      await page.goto("/");
      await signIn(page);
      await expect(button(page, "Continue with Telegram")).toBeDisabled();
      await expect(page).toHaveURL(/\/sales\/SO-0032$/);
    });

    test.describe("when Telegram never answers the question about messages", () => {
      test.use({ telegram: telegramApp("ios").replace("(done) => done(false)", "() => {}") });

      test("opens the sale from the post anyway", async ({ page }) => {
        await page.goto("/");
        await signIn(page);
        await expect(page).toHaveURL(/\/sales\/SO-0032$/);
      });
    });

    test("opens the sale from the post, also when the language changes while signing in", async ({ page }) => {
      await slowStart(page, telegramApp("ios"));
      await page.goto("/");
      await signIn(page);
      await pressInTelegram(page, "openMenu");
      await page.getByRole("dialog").getByText("ភាសាខ្មែរ").click();
      await expect(page.locator("html")).toHaveAttribute("lang", "km");
      await expect(page).toHaveURL(/\/sales\/SO-0032$/);
    });

    test.describe("when only the address has the sale", () => {
      test.use({ telegram: telegramApp("ios").replace('{ start_param: "SO-0032" }', "{}") });

      test("opens that sale", async ({ page }) => {
        await page.goto("/?tgWebAppStartParam=SO-0031");
        await signIn(page);
        await expect(page).toHaveURL(/\/sales\/SO-0031$/);
      });
    });

    test.describe("when signing in fails", () => {
      test.use({ expectedProblem: /ERR_FAILED/ });

      test("asks about messages only after signing in", async ({ page }) => {
        await page.addInitScript(() => {
          (window as unknown as { asked: number }).asked = 0;
        });
        await page.route("https://telegram.org/**", (route) =>
          route.fulfill({
            contentType: "text/javascript",
            body: telegramApp("ios").replace("(done) => done(false)", "(done) => { window.asked++; done(true); }"),
          }),
        );
        const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked);
        await page.route("**/api/v1/buyer/session", (route) => route.abort());
        await page.goto("/");
        await signIn(page);
        await expect(page.getByText("Check your connection and try again.")).toBeVisible();
        expect(await asked()).toBe(0);
        await page.unroute("**/api/v1/buyer/session");
        await button(page, "Try again").click();
        await expect(page).toHaveURL(/\/sales\/SO-0032$/);
        expect(await asked()).toBe(1);
      });
    });

    test.describe("when the answer cannot be saved", () => {
      test.use({ telegram: telegramApp("ios").replace("done(false)", "done(true)"), scenario: "empty", expectedProblem: /ERR_FAILED|404/ });

      test("goes on, and says where to turn on messages", async ({ page }) => {
        await page.route("**/api/v1/buyer/me", (route) => (route.request().method() === "PATCH" ? route.abort() : route.continue()));
        await page.goto("/");
        await signIn(page);
        await expect(page.getByText("Messages are not on yet. Turn them on in your profile.")).toBeVisible();
        await expect(page).toHaveURL(/\/sales\/SO-0032$/);
      });
    });
  });

  test("saves the language that was chosen before signing in", async ({ page }) => {
    await page.goto("/welcome");
    const saved = page.waitForRequest((request) => request.method() === "PATCH" && request.postDataJSON().locale);
    await signIn(page);
    expect((await saved).postDataJSON()).toEqual({ locale: "en" });
  });

  test("another post opens its own sale, before and after signing in", async ({ page }) => {
    await page.goto("/?startapp=SO-0032");
    await expect(page).toHaveURL(/\/welcome\?next=.*SO-0032$/);
    await page.getByRole("link", { name: "Close" }).click();
    await expect(page).toHaveURL(/\/demo\/channel$/);
    await follow(page, "/?startapp=SO-0031");
    await expect(page).toHaveURL(/\/welcome\?next=.*SO-0031$/);
    await signIn(page);
    await expect(page).toHaveURL(/\/sales\/SO-0031$/);
    for (const number of ["SO-0032", "SO-0031"]) {
      await follow(page, "/demo/channel");
      await expect(page).toHaveURL(/\/demo\/channel$/);
      await follow(page, `/?startapp=${number}`);
      await expect(page).toHaveURL(new RegExp(`/sales/${number}$`));
    }
  });
});

test.describe("later, inside Telegram", () => {
  test.use({ telegram: telegramApp("ios") });

  test("a post opens its sale at once, also when everything starts slowly", async ({ page }) => {
    await slowStart(page, telegramApp("ios"));
    const seen: string[] = [];
    page.on("framenavigated", (frame) => seen.push(new URL(frame.url()).pathname));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Cucumber and pumpkin" })).toBeVisible();
    await expect(page).toHaveURL(/\/sales\/SO-0032$/);
    expect(seen).not.toContain("/welcome");
  });
});

test.describe("the button in the bot's message", () => {
  test.use({ scenario: "day2" });

  for (const signedIn of [true, false]) {
    test.describe(signedIn ? "for a returning buyer" : "for a new buyer", () => {
      test.use({ signedIn, telegram: telegramApp("ios").replace("SO-0032", "pickup_0147") });

      test("opens the pickup code", async ({ page }) => {
        await page.goto("/");
        if (!signedIn) await signIn(page);
        await expect(page).toHaveURL(/\/orders\/0147\/pickup$/);
        await expect(page.getByRole("img", { name: /code/i })).toBeVisible();
      });
    });
  }

  test("may have the order number alone, or with another word", async ({ page }) => {
    for (const value of ["0147", "order-0147", "orders_0147_pickup"]) {
      await page.goto(`/?startapp=${value}`);
      await expect(page).toHaveURL(/\/orders\/0147\/pickup$/);
    }
  });
});

test("a link with anything but the number of a sale or an order opens all open sales", async ({ page, baseURL }) => {
  for (const value of ["SO-0031/../../orders", "//example.com", "SO-0031?x=1", "so-0031", "SO-", "SO-0031\n", "basket", "0147/../../basket", "0147\n", "op_1"]) {
    await page.goto(`/?startapp=${encodeURIComponent(value)}`);
    await expect(page).toHaveURL(`${baseURL}/sales`);
  }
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
  test.use({ expectedProblem: /401|503|ERR_FAILED/ });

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

  test("the reason fits: only without an answer is it the connection", async ({ page }) => {
    await failNext(page, 503);
    await page.goto("/sales");
    await expect(page.getByRole("heading", { name: "We could not sign you in" })).toBeVisible();
    await expect(page.getByText("This could not be done. Please try again later.")).toBeVisible();
    await page.route("**/api/v1/buyer/session", (route) => route.abort());
    await button(page, "Try again").click();
    await expect(page.getByText("Check your connection and try again.")).toBeVisible();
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
