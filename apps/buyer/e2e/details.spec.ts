import { button, choose, chooseFiveKg, control, expect, openPanel, openSale, pay, test } from "./fixtures";

test("quantity control opens, closes and stops at the kg left", async ({ page }) => {
  await openSale(page);
  const remove = button(page, "Remove 1 kg of Long beans");
  await expect(remove).toHaveCount(0);
  await choose(page, "Long beans", 1);
  await remove.click();
  await expect(remove).toHaveCount(0);
  await expect(button(page, "Add 1 kg of Long beans")).toBeFocused();
  await choose(page, "Long beans", 18);
  await expect(button(page, "Add 1 kg of Long beans")).toBeDisabled();
  await expect(button(page, "Add to basket, 18 kg, 81,000 ៛")).toBeEnabled();
});

test("switching sale: finish the first basket, or empty it", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  await page.goto("/sales");
  await button(page, "View goods").nth(1).click();
  const sheet = page.getByRole("dialog", { name: "Start a new basket?" });
  await expect(sheet).toContainText("Your basket has 5 kg from Mixed vegetables.");
  await button(page, "Finish this basket first").click();
  await expect(page).toHaveURL(/\/basket$/);
  await expect(button(page, "Change quantity, Morning glory, 2 kg")).toBeVisible();

  // A link straight to the other sale asks too.
  await page.goto("/?startapp=SO-0025");
  await button(page, "Empty it and open the other sale").click();
  await expect(sheet).toBeHidden();
  await choose(page, "Pumpkin", 1);
  await button(page, "Add to basket, 1 kg, 2,100 ៛").click();
  await expect(button(page, "Change quantity, Pumpkin, 1 kg")).toBeVisible();
  await expect(button(page, /^Change quantity, Morning glory/)).toBeHidden();
});

test("the main sales screen shows a floating basket when there are goods", async ({ page }) => {
  await openSale(page);
  const basket = page.getByRole("link", { name: /^Open basket/ });
  const back = page.getByRole("link", { name: "Back" });
  await back.click();
  await expect(button(page, "View goods")).toHaveCount(2);
  await expect(basket).toHaveCount(0);

  // Goods count even without "Add to basket".
  await button(page, "View goods").first().click();
  await choose(page, "Morning glory", 2);
  await choose(page, "Cucumber", 1);
  await back.click();
  await expect(page.getByRole("link", { name: "Open basket, 3 kg" })).toHaveText("2");
  await button(page, "View goods").nth(1).click();
  await expect(page.getByRole("dialog", { name: "Start a new basket?" })).toBeVisible();
  await page.keyboard.press("Escape");
  await basket.click();
  await expect(button(page, "Pay 8,500 ៛")).toBeVisible();
});

test("basket rows change the quantity and remove goods", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  const add = button(page, "Add 1 kg of Cucumber");
  await expect(add).toHaveCount(0);
  await button(page, "Change quantity, Cucumber, 2 kg").click();
  await add.click();
  await expect(button(page, "Pay 18,000 ៛")).toBeVisible();
  // Opening another row closes this one.
  await button(page, "Change quantity, Morning glory, 2 kg").click();
  await expect(add).toHaveCount(0);
  await button(page, "Remove 1 kg of Morning glory").click();
  await button(page, "Remove 1 kg of Morning glory").click();
  // The last kg asks first.
  await expect(page.getByRole("dialog", { name: "Remove Morning glory?" })).toBeVisible();
  await button(page, "Keep it").click();
  await expect(button(page, "Pay 15,000 ៛")).toBeVisible();
  await button(page, "Change quantity, Morning glory, 1 kg").click();
  await button(page, "Remove 1 kg of Morning glory").click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(button(page, "Pay 12,000 ៛")).toBeVisible();
  await button(page, "Change quantity, Long beans, 1 kg").click();
  await button(page, "Remove 1 kg of Long beans").click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await button(page, "Change quantity, Cucumber, 3 kg").click();
  for (let i = 0; i < 3; i++) await button(page, "Remove 1 kg of Cucumber").click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("Your basket is empty")).toBeVisible();
});

test("basket needs a point and phone, keeps them, and shows what ran out", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  await button(page, "Pay 15,500 ៛").click();
  await expect(page.getByText("Choose a drop-off point.")).toBeVisible();
  await expect(page.getByText("Enter a phone number with 8 to 15 digits.")).toBeVisible();
  await page.getByLabel("National Bank of Cambodia (Phnom Penh branch)").check();
  await page.getByLabel("Phone number").fill("+855 12 345 678");

  await page.reload();
  await expect(page.getByLabel("National Bank of Cambodia (Phnom Penh branch)")).toBeChecked();
  await expect(page.getByLabel("Phone number")).toHaveValue("+855 12 345 678");

  await control(page, /^Sell out a product/);
  await expect(page.getByText("Morning glory is sold out.")).toBeVisible();
  await button(page, "Pay 15,500 ៛").click();
  await expect(page.getByText("Morning glory is sold out, so we removed it.")).toBeVisible();
  await button(page, "Pay 9,500 ៛").click();
  await expect(page).toHaveURL(/\/orders\/0147\/pay$/);
});

test("the hold ends, and the goods go back on sale", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  await pay(page);
  await page.reload();
  await expect(page.getByText("Order 0147")).toBeVisible();
  await control(page, "Hold ends");
  await expect(page.getByRole("heading", { name: "Time to pay has ended" })).toBeVisible();
  await page.getByRole("link", { name: "Choose goods again" }).click();
  await expect(page.getByText("22 kg left")).toBeVisible();
  await expect(button(page, "Choose goods")).toBeDisabled();
});

test("closing the sale on screen, then resetting", async ({ page }) => {
  await openSale(page);
  await control(page, "Close this sale (SO-0024)");
  await expect(page.getByRole("heading", { name: "This sale is closed" })).toBeVisible();
  await expect(page.getByText("Cucumber and pumpkin")).toBeVisible();
  await openPanel(page);
  const start = Date.now();
  await button(page, "Reset demo").click();
  await button(page, "Continue with Telegram").click();
  await expect(button(page, "View goods")).toHaveCount(2);
  expect(Date.now() - start).toBeLessThan(5_000);
});

test("yesterday's sale is closed, and unknown links are explained", async ({ page }) => {
  await openSale(page, "SO-0023");
  await expect(page.getByText(/Orders closed on .* at 15:00\. Other sales are still open\./)).toBeVisible();
  await page.goto("/sales/SO-9999");
  await expect(page.getByRole("heading", { name: "We cannot find this sale" })).toBeVisible();
});

test("old demo data resets by itself", async ({ page }) => {
  await openSale(page);
  await page.evaluate(() => {
    const clock = JSON.parse(localStorage.getItem("agri-demo-clock")!);
    clock.resetAt -= 3 * 3600_000 + 60_000;
    localStorage.setItem("agri-demo-clock", JSON.stringify(clock));
  });
  await page.goto("/sales");
  await button(page, "Continue with Telegram").click();
  await expect(page.getByText("Closes 15:00")).toBeVisible();
});

test.describe("in Khmer", () => {
  test.use({ language: "km" });

  test("starts in Khmer, switches under the menu, and remembers the choice", async ({ page }) => {
    await page.goto("/?startapp=SO-0024");
    await button(page, "បន្តជាមួយ Telegram").click();
    await expect(page.getByRole("heading", { name: "ត្រកួន" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "km");
    await button(page, "បន្ថែមត្រកួន 1 គីឡូ").click();

    await button(page, "ម៉ឺនុយ").click();
    await expect(page.getByRole("radio", { name: "ភាសាខ្មែរ" })).toBeChecked();
    await page.getByRole("radio", { name: "English" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    // The choice made in Khmer is still there.
    await expect(button(page, "Add to basket, 1 kg, 3,000 ៛")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { name: "Morning glory" })).toBeVisible();
  });

  test("works when storage is blocked", async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }),
    );
    await page.goto("/?startapp=SO-0024");
    await button(page, "ម៉ឺនុយ").click();
    await page.getByRole("radio", { name: "English" }).click();
    await button(page, "Continue with Telegram").click();
    await chooseFiveKg(page);
  });
});

test("the page cannot zoom or move, but the content scrolls", async ({ page }) => {
  await openSale(page);
  await expect(button(page, "Add 1 kg of Pumpkin")).toBeAttached();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.synthesizePinchGesture", { x: 190, y: 400, scaleFactor: 2, gestureSourceType: "touch" });
  const swipe = (y: number) =>
    cdp.send("Input.synthesizeScrollGesture", { x: 190, y, yDistance: -300, gestureSourceType: "touch" });
  await swipe(30); // On the header.
  const state = () =>
    page.evaluate(() => ({
      zoom: window.visualViewport?.scale,
      page: window.scrollY + (window.visualViewport?.offsetTop ?? 0),
      content: [...document.querySelectorAll("main")].some((main) => main.scrollTop > 0),
    }));
  expect(await state()).toEqual({ zoom: 1, page: 0, content: false });
  await swipe(400);
  expect(await state()).toEqual({ zoom: 1, page: 0, content: true });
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

test("the screen follows a swipe to the right, and goes back when let go far enough", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  // The page gets no touches while a screen is still sliding.
  await page.waitForTimeout(600);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const drag = async (dx: number, dy = 0) => {
    await touch("touchStart", 180, 400);
    for (let step = 1; step <= 10; step++) await touch("touchMove", 180 + (dx * step) / 10, 400 + (dy * step) / 10);
  };
  const moved = () =>
    button(page, /^Pay /).evaluate((pay) => new DOMMatrix(getComputedStyle(pay.closest("main ~ div")!.parentElement!).transform).e);

  // A short drag moves the screen, with the sale below it. A rest before letting go rules out a flick.
  await drag(100);
  expect(await moved()).toBeGreaterThan(60);
  await expect(page.locator("[inert]").getByText("Add to basket, 5 kg, 15,500 ៛")).toBeVisible();
  await page.waitForTimeout(150);
  await touch("touchEnd");
  await expect.poll(moved).toBe(0);
  await expect(page.locator("[inert]")).toHaveCount(0);
  await expect(page).toHaveURL(/\/basket$/);

  // To the left, or while scrolling, nothing moves.
  for (const [dx, dy] of [[-150, 0], [60, -120]]) {
    await drag(dx, dy);
    expect(await moved()).toBe(0);
    await touch("touchEnd");
  }
  await expect(page).toHaveURL(/\/basket$/);

  await drag(200);
  await page.waitForTimeout(150);
  await touch("touchEnd");
  await expect(page).toHaveURL(/\/sales\/SO-0024$/);
  await expect(page.locator("[inert]")).toHaveCount(0);
  await expect(button(page, "Add to basket, 5 kg, 15,500 ៛")).toBeVisible();
  // The basket is back in its place for the next visit.
  await button(page, "Add to basket, 5 kg, 15,500 ៛").click();
  await expect(page).toHaveURL(/\/basket$/);
  expect(await moved()).toBe(0);
});

test("tabs switch between sales and orders", async ({ page }) => {
  await page.goto("/sales");
  await button(page, "Continue with Telegram").click();
  const tabs = page.getByRole("navigation", { name: "Main" });
  await tabs.getByRole("link", { name: "My orders" }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByText("Order 0131")).toBeVisible();
  await expect(tabs.getByRole("link", { name: "My orders" })).toHaveAttribute("aria-current", "page");
  await tabs.getByRole("link", { name: "Open sales" }).click();
  await expect(button(page, "View goods")).toHaveCount(2);
  // Screens with their own bottom button have no tabs.
  await button(page, "View goods").first().click();
  await expect(tabs).toHaveCount(0);
});

test("profile fills in the basket, and back returns to it", async ({ page }) => {
  await openSale(page);
  await chooseFiveKg(page);
  await button(page, "Menu").click();
  await page.getByRole("link", { name: "Profile Dara" }).click();
  await expect(page.getByRole("heading", { name: "Dara" })).toBeVisible();
  const phone = page.getByRole("textbox", { name: "Phone number" });
  await phone.fill("12");
  await page.getByRole("radio", { name: "National Bank of Cambodia (Phnom Penh branch)" }).check();
  await expect(page.getByText("Enter a phone number with 8 to 15 digits.")).toBeVisible();
  await phone.fill("012 345 678");
  await page.reload();
  await expect(phone).toHaveValue("012 345 678");
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/basket$/);
  await expect(page.getByRole("radio", { name: "National Bank of Cambodia (Phnom Penh branch)" })).toBeChecked();
  await button(page, "Pay 15,500 ៛").click();
  await expect(page).toHaveURL(/\/pay$/);
});

// A small stand-in that records every call. The buyer refuses bot messages.
const telegramApp = (platform: string) => `
      const calls = (window.calls = []);
      const log = (name) => (...args) => void calls.push([name, ...args.filter((a) => typeof a !== "function")].join(" "));
      window.Telegram = { WebApp: {
        platform: "${platform}",
        initDataUnsafe: { user: { id: 1, first_name: "Sokha", last_name: "Chan", username: "sokha_c", photo_url: "/products/pumpkin.webp" }, start_param: "SO-0025" },
        isVersionAtLeast: () => true,
        ready: log("ready"), expand: log("expand"), requestFullscreen: log("fullscreen"),
        setHeaderColor: log("header"), setBackgroundColor: log("background"), setBottomBarColor: log("bottom"), disableVerticalSwipes: log("no swipes"),
        enableClosingConfirmation: log("confirm on"), disableClosingConfirmation: log("confirm off"),
        requestWriteAccess: (done) => done(false),
        BackButton: { show: log("back show"), hide: log("back hide"),
          onClick: (f) => { window.goBack = f; }, offClick: () => {} },
        SettingsButton: { show: log("menu show"), hide: log("menu hide"),
          onClick: (f) => { window.openMenu = f; }, offClick: () => {} },
        HapticFeedback: { impactOccurred: log("tap"), notificationOccurred: log("notify") },
      } };`;

test.describe("inside Telegram", () => {
  test.use({ telegram: telegramApp("ios") });

  test("profile shows the Telegram name, username and photo", async ({ page }) => {
    await page.goto("/");
    await button(page, "Continue with Telegram").click();
    await expect(page).toHaveURL(/\/sales\/SO-0025$/);
    // Our menu opens from Telegram's own menu, so there is no burger button.
    await expect(button(page, "Menu")).toHaveCount(0);
    await page.evaluate(() => (window as unknown as { openMenu: () => void }).openMenu());
    await page.getByRole("link", { name: "Profile Sokha Chan" }).click();
    await expect(page.getByRole("heading", { name: "Sokha Chan" })).toBeVisible();
    await expect(page.getByText("@sokha_c")).toBeVisible();
    // The sale screen is still in the page, but hidden, and it shows the same picture as a product.
    await expect(page.locator('main img[src="/products/pumpkin.webp"]').filter({ visible: true })).toBeVisible();
  });

  test("uses the link, back button, haptics and closing confirmation", async ({ page }) => {
    const calls = () => page.evaluate(() => (window as unknown as { calls: string[] }).calls);
    await page.goto("/");
    await button(page, "Continue with Telegram").click();
    await expect(page.getByText("Ready messages will not arrive.")).toBeVisible();
    await expect(page).toHaveURL(/\/sales\/SO-0025$/);
    expect(await calls()).toEqual(expect.arrayContaining(["ready", "expand", "fullscreen", "header #ffffff", "no swipes", "back show", "menu show"]));
    await expect(page.getByRole("link", { name: "Back" })).toHaveCount(0);

    await choose(page, "Pumpkin", 1);
    expect(await calls()).toContain("tap light");
    await button(page, /^Add to basket/).click();
    await expect(page).toHaveURL(/\/basket$/);
    expect(await calls()).not.toContain("confirm on");
    await pay(page);
    await expect.poll(calls).toContain("confirm on");
    await button(page, "Open banking app").click();
    await expect(page).toHaveURL(/\/orders\/0147$/, { timeout: 15_000 });
    expect(await calls()).toEqual(expect.arrayContaining(["notify success", "confirm off"]));

    await page.evaluate(() => (window as unknown as { goBack: () => void }).goBack());
    await expect(page).toHaveURL(/\/sales$/);
    expect((await calls()).filter((call) => call.startsWith("back")).at(-1)).toBe("back hide");
    // The menu stays available after moving between screens.
    expect((await calls()).filter((call) => call.startsWith("menu")).at(-1)).toBe("menu show");
  });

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

test.describe("inside Telegram on a computer", () => {
  test.use({ telegram: telegramApp("tdesktop") });

  test("does not open in fullscreen", async ({ page }) => {
    await page.goto("/");
    await expect(button(page, "Continue with Telegram")).toBeVisible();
    const calls = await page.evaluate(() => (window as unknown as { calls: string[] }).calls);
    expect(calls).toContain("expand");
    expect(calls).not.toContain("fullscreen");
  });
});
