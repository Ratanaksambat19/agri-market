import { button, expect, test, title } from "./fixtures";

test("a phone can install the app", async ({ page }) => {
  await page.goto("/sign-in");
  // As the browser reads it. It also says what is wrong with the file.
  const cdp = await page.context().newCDPSession(page);
  const { data, errors } = await cdp.send("Page.getAppManifest");
  expect(errors).toEqual([]);
  const manifest = JSON.parse(data ?? "{}");
  expect(manifest).toMatchObject({ start_url: "/", display: "standalone" });

  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  for (const src of [...manifest.icons.map((icon: { src: string }) => icon.src), apple]) {
    const answer = await page.request.get(src);
    expect(answer.headers()["content-type"], src).toBe("image/png");
  }
});

test.describe("the button on the Account screen", () => {
  test.use({ person: "distributor" });
  const NAME = "Add to home screen";

  test("asks at once where the browser can, and only once for each offer", async ({ page }) => {
    await page.goto("/account");
    await expect(button(page, NAME)).toBeVisible();
    // Chrome only sends the real event to a person who has used the site for a while.
    const wasStopped = await page.evaluate(() => {
      const offer = new Event("beforeinstallprompt", { cancelable: true });
      Object.assign(offer, { prompt: async () => void (document.title += " asked") });
      return !window.dispatchEvent(offer);
    });
    expect(wasStopped).toBe(true);
    await button(page, NAME).click();
    await expect(page).toHaveTitle(/ asked$/);
    await expect(page.getByRole("dialog", { name: NAME })).toBeHidden();
    await button(page, NAME).click();
    await expect(page.getByRole("dialog", { name: NAME })).toContainText("Chrome");
    await expect(page).not.toHaveTitle(/asked asked/);
  });

  test("shows the steps for Safari on an iPhone", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: false }));
    await page.goto("/account");
    await button(page, NAME).click();
    const sheet = page.getByRole("dialog", { name: NAME });
    await expect(sheet.getByRole("listitem")).toHaveCount(4);
    await expect(sheet).toContainText("Safari");
    await page.goBack();
    await expect(sheet).toBeHidden();
  });

  test("is not there in the installed app", async ({ page }) => {
    // Chrome's own emulation leaves out this one, so the page gets the answer of an installed app.
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (query) => real(query === "(display-mode: standalone)" ? "all" : query);
    });
    await page.goto("/account");
    await expect(title(page)).toHaveText("Account");
    await expect(button(page, "Sign out")).toBeVisible();
    await expect(button(page, NAME)).toHaveCount(0);
  });
});
