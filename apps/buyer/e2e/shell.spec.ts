import type { CDPSession, Locator } from "@playwright/test";
import {
  button,
  choose,
  chooseFiveKg,
  expect,
  fillSampleBasket,
  openPanel,
  openSale,
  pressInTelegram,
  signIn,
  telegramApp,
  telegramCalls,
  test,
} from "./fixtures";

// What every screen shares: tabs, menu, language, scrolling, swipes and Telegram. transitions.spec.ts has the slides.

/**
 * Real fingers. Not Input.synthesizePinchGesture and synthesizeScrollGesture: in some Chrome versions, such as 159,
 * those move and zoom no page at all, so a check that the page stays still always passes.
 */
const touch = (cdp: CDPSession, type: "touchStart" | "touchMove" | "touchEnd", ...fingers: [x: number, y: number][]) =>
  cdp.send("Input.dispatchTouchEvent", { type, touchPoints: fingers.map(([x, y], id) => ({ x, y, id })) });

test("tabs switch between sales and orders", async ({ page }) => {
  await page.goto("/sales");
  const tabs = page.getByRole("navigation", { name: "Main" });
  await tabs.getByRole("link", { name: "My orders" }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByRole("link", { name: /0072/ })).toBeVisible();
  await expect(tabs.getByRole("link", { name: "My orders" })).toHaveAttribute("aria-current", "page");
  await tabs.getByRole("link", { name: "Open sales" }).click();
  // An order can have the name of a sale too.
  await expect(page).toHaveURL(/\/sales$/);
  await expect(page.getByRole("link", { name: /Mixed vegetables/ })).toBeVisible();
  // Screens with their own bottom button have no tabs.
  await page.getByRole("link", { name: /Mixed vegetables/ }).click();
  await expect(page).toHaveURL(/\/sales\/SO-0031$/);
  await expect(tabs).toHaveCount(0);
});

test("the menu slides in from the right edge", async ({ page }) => {
  await openSale(page);
  const width = page.viewportSize()!.width;
  const positions = await button(page, "Menu").evaluate(async (menu: HTMLElement) => {
    menu.click();
    const seen: number[] = [];
    for (const start = performance.now(); performance.now() - start < 500; ) {
      await new Promise(requestAnimationFrame);
      const panel = document.querySelector("dialog.drawer[open] > *");
      if (panel) seen.push(panel.getBoundingClientRect().x);
    }
    return seen;
  });
  expect(positions[0]).toBeGreaterThan(width * 0.8);
  expect(positions).toEqual([...positions].sort((a, b) => b - a)); // Only ever moves left.
  expect(positions.at(-1)).toBeCloseTo(width * 0.2, 0);
});

test("the basket shows goods from two sales above the order form", async ({ page }) => {
  await fillSampleBasket(page);
  const top = async (name: string) => (await page.getByRole("main").getByRole("heading", { name }).boundingBox())!.y;
  await expect(page.getByRole("heading", { name: "Where will you pick up?" })).toBeVisible();
  expect(await top("Mixed vegetables")).toBeLessThan(await top("Cucumber and pumpkin"));
  expect(await top("Cucumber and pumpkin")).toBeLessThan(await top("Where will you pick up?"));
  // The button belongs to the form, but it stays below the content.
  await expect(page.getByRole("main").getByRole("button", { name: "Order 22,300 ៛" })).toHaveCount(0);
  await expect(button(page, "Order 22,300 ៛")).toBeVisible();
});

test("a long press on the title opens the demo panel", async ({ page }) => {
  await page.goto("/sales");
  await openPanel(page);
});

test("the page cannot zoom or move, but the content scrolls", async ({ page }) => {
  await openSale(page);
  await expect(button(page, "Add 1 kg of Pumpkin")).toBeAttached();
  const cdp = await page.context().newCDPSession(page);
  // Two fingers move apart, from 120 to 320 px.
  await touch(cdp, "touchStart", [190, 340], [190, 460]);
  for (let step = 1; step <= 20; step++) await touch(cdp, "touchMove", [190, 340 - 5 * step], [190, 460 + 5 * step]);
  await touch(cdp, "touchEnd");
  const swipeUp = async (y: number) => {
    await touch(cdp, "touchStart", [190, y]);
    for (let step = 1; step <= 30; step++) await touch(cdp, "touchMove", [190, y - 10 * step]);
    await touch(cdp, "touchEnd");
  };
  await swipeUp(30); // On the header.
  const state = () =>
    page.evaluate(() => ({
      zoom: window.visualViewport?.scale,
      page: window.scrollY + (window.visualViewport?.offsetTop ?? 0),
      content: [...document.querySelectorAll("main")].some((main) => main.scrollTop > 0),
    }));
  expect(await state()).toEqual({ zoom: 1, page: 0, content: false });
  await swipeUp(400);
  expect(await state()).toEqual({ zoom: 1, page: 0, content: true });
});

test("the screen follows a swipe to the right, and goes back when let go far enough", async ({ page }) => {
  await page.goto("/sales");
  await page.getByRole("link", { name: /Mixed vegetables/ }).click();
  await chooseFiveKg(page);
  // The page gets no touches while a screen is still sliding.
  await page.waitForTimeout(600);
  const cdp = await page.context().newCDPSession(page);
  const drag = async (dx: number, dy = 0) => {
    await touch(cdp, "touchStart", [180, 400]);
    for (let step = 1; step <= 10; step++) await touch(cdp, "touchMove", [180 + (dx * step) / 10, 400 + (dy * step) / 10]);
  };
  const title = page.getByRole("heading", { level: 1, name: "Your basket" });
  const moved = () =>
    title.evaluate((heading) => new DOMMatrix(getComputedStyle(heading.closest("header")!.parentElement!).transform).e);

  // A short drag moves the screen, with the sales below it. A rest before letting go rules out a flick.
  await drag(100);
  expect(await moved()).toBeGreaterThan(60);
  await expect(page.locator("[inert]").getByText("Cucumber and pumpkin")).toBeVisible();
  await page.waitForTimeout(150);
  await touch(cdp, "touchEnd");
  await expect.poll(moved).toBe(0);
  await expect(page.locator("[inert]")).toHaveCount(0);
  await expect(page).toHaveURL(/\/basket$/);

  // To the left, or while scrolling, nothing moves.
  for (const [dx, dy] of [[-150, 0], [60, -120]]) {
    await drag(dx, dy);
    expect(await moved()).toBe(0);
    await touch(cdp, "touchEnd");
  }
  await expect(page).toHaveURL(/\/basket$/);

  await drag(200);
  await page.waitForTimeout(150);
  await touch(cdp, "touchEnd");
  await expect(page).toHaveURL(/\/sales$/);
  await expect(page.locator("[inert]")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Cucumber and pumpkin/ })).toBeVisible();
  // The basket is back in its place for the next visit.
  await page.getByRole("link", { name: "Open basket, 5 kg" }).click();
  await expect(page).toHaveURL(/\/basket$/);
  expect(await moved()).toBe(0);
});

test.describe("in Khmer", () => {
  test.use({ language: "km", signedIn: false });

  test("starts in Khmer, switches under the menu, and remembers the choice", async ({ page }) => {
    await page.goto("/?startapp=SO-0031");
    await button(page, "បន្តជាមួយ Telegram").click();
    await expect(page.getByRole("heading", { name: "ត្រកួន" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "km");
    await button(page, "បន្ថែមត្រកួន 1 គីឡូ").click();
    await button(page, "ដាក់ក្នុងកន្ត្រក 1 គីឡូ 3,000 ៛").click();
    await expect(page).toHaveURL(/\/basket$/);

    await button(page, "ម៉ឺនុយ").click();
    await expect(page.getByRole("radio", { name: "ភាសាខ្មែរ" })).toBeChecked();
    await page.getByRole("radio", { name: "English" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    // The goods chosen in Khmer are still there. Their names come from the server, in the new language.
    await expect(page.getByRole("main").getByText("Morning glory")).toBeVisible();
    await expect(button(page, "Order 3,000 ៛")).toBeVisible();

    await page.goto("/sales/SO-0031");
    await expect(page.getByRole("heading", { name: "Morning glory" })).toBeVisible();
  });

  test("works when storage is blocked", async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }),
    );
    await page.goto("/?startapp=SO-0031");
    await button(page, "ម៉ឺនុយ").click();
    await page.getByRole("radio", { name: "English" }).click();
    await signIn(page);
    await chooseFiveKg(page);
  });
});

test.describe("a Khmer title", () => {
  test.use({ language: "km" });

  test("loses nothing below the line, nor does the name in the menu", async ({ page }) => {
    await page.goto("/orders");
    // Letters that hang far below the line, with signs above it.
    const hard = "កន្ត្រក ខ្ញុំ ជញ្ជូន ស្ត្រី";
    const cutsNothing = async (texts: Locator) => {
      // Not the locator again: the text it looks for is about to change.
      const lines = await texts.elementHandles();
      for (const line of lines) await line.evaluate((one, text) => (one.textContent = text), hard);
      // Each line, and the 6 px below it. More than that has borders, which are not always drawn the same.
      const pictures = async () => {
        const all: Buffer[] = [];
        for (const line of lines) {
          const { x, y, width } = (await line.boundingBox())!;
          const height = 6 + (await line.evaluate((one) => parseFloat(getComputedStyle(one as HTMLElement).lineHeight)));
          all.push(await page.screenshot({ clip: { x, y, width, height } }));
        }
        return Buffer.concat(all);
      };
      const shown = await pictures();
      for (const line of lines) await line.evaluate((one) => ((one as HTMLElement).style.overflow = "visible"));
      return shown.equals(await pictures());
    };
    const header = page.locator("header").filter({ visible: true });
    await expect(header.getByRole("heading", { level: 1 })).toBeVisible();
    const lines = header.locator("h1, p > span:first-child");
    await expect(lines).toHaveCount(2);
    expect(await cutsNothing(lines)).toBe(true);
    expect((await header.boundingBox())?.height).toBe(61);

    await button(page, "ម៉ឺនុយ").click();
    const menu = page.getByRole("dialog");
    const name = menu.getByRole("link").getByText("Dara", { exact: true });
    await expect(name).toBeVisible();
    // Two pictures are only the same when the menu has stopped sliding.
    await menu.evaluate((one) => Promise.all(one.getAnimations({ subtree: true }).map(({ finished }) => finished)));
    expect(await cutsNothing(name)).toBe(true);
  });
});

test.describe("inside Telegram", () => {
  test.use({ telegram: telegramApp("ios") });

  test("the menu opens from Telegram's own menu", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/sales\/SO-0032$/);
    await expect(page.getByRole("heading", { name: "Pumpkin", exact: true })).toBeVisible();
    await expect(button(page, "Menu")).toHaveCount(0);
    await pressInTelegram(page, "openMenu");
    await page.getByRole("link", { name: "Profile Dara" }).click();
    await expect(page).toHaveURL(/\/profile\?from=/);
  });

  test("uses the link, back button and haptics", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/sales\/SO-0032$/);
    await expect
      .poll(() => telegramCalls(page))
      .toEqual(expect.arrayContaining(["ready", "expand", "fullscreen", "header #ffffff", "no swipes", "back show", "menu show"]));
    await expect(page.getByRole("link", { name: "Back" })).toHaveCount(0);

    await choose(page, "Pumpkin", 1);
    expect(await telegramCalls(page)).toContain("tap light");
    await button(page, /^Add to basket/).click();
    await expect(page).toHaveURL(/\/basket$/);

    await pressInTelegram(page, "goBack");
    await expect(page).toHaveURL(/\/sales$/);
    const last = async (name: string) => (await telegramCalls(page)).filter((call) => call.startsWith(name)).at(-1);
    await expect.poll(() => last("back")).toBe("back hide");
    // The menu stays available after moving between screens.
    await expect.poll(() => last("menu")).toBe("menu show");
  });

  test("sends Telegram's data to start the session, exactly as it is", async ({ page }) => {
    const session = page.waitForRequest("**/api/v1/buyer/session");
    await page.goto("/sales");
    expect((await session).postDataJSON()).toEqual({ initData: "user=%7B%22id%22%3A1%7D&auth_date=1798434000&hash=abc123" });
    await expect(page.getByRole("link", { name: /Mixed vegetables/ })).toBeVisible();
  });

  test.describe("the first time", () => {
    test.use({ signedIn: false });

    test("puts the title in Telegram's header, between its buttons, in fullscreen", async ({ page }) => {
      await page.goto("/");
      const title = page.getByRole("heading", { level: 1 });
      await expect(button(page, "Continue with Telegram")).toBeVisible();
      // Telegram's script sets these when fullscreen starts.
      await page.evaluate(() => {
        document.documentElement.style.setProperty("--tg-safe-area-inset-top", "59px");
        document.documentElement.style.setProperty("--tg-content-safe-area-inset-top", "46px");
      });
      await expect.poll(async () => (await title.boundingBox())?.y).toBeGreaterThanOrEqual(59);
      const box = (await title.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(105);
      expect(box.x).toBeGreaterThanOrEqual(90);
      expect(box.x + box.width).toBeLessThanOrEqual(300);
      // The page starts below the header.
      expect((await page.getByRole("main").boundingBox())!.y).toBeGreaterThanOrEqual(105);
    });
  });
});

test.describe("inside Telegram on a computer", () => {
  test.use({ telegram: telegramApp("tdesktop") });

  test("does not open in fullscreen", async ({ page }) => {
    await page.goto("/sales");
    await expect(page.getByRole("link", { name: /Mixed vegetables/ })).toBeVisible();
    const calls = await telegramCalls(page);
    expect(calls).toContain("expand");
    expect(calls).not.toContain("fullscreen");
  });
});
