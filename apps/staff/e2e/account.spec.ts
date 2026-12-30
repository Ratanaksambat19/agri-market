import type { Page } from "@playwright/test";
import { button, expect, names, signInOnPage, signOut, slowDown, tabs, test, title } from "./fixtures";

const main = (page: Page) => page.getByRole("main");
/** The value next to a label. */
const row = (page: Page, label: string) => main(page).locator("dl > div").filter({ hasText: label }).locator("dd");
const sheet = (page: Page) => page.getByRole("dialog", { name: "Sign out?" });

test.describe("a distributor", () => {
  test.use({ person: "distributor" });

  test("sees who they are, and no permission names", async ({ page }) => {
    await page.goto("/account");
    await expect(main(page).getByRole("heading", { name: "Vichea" })).toBeVisible();
    await expect(row(page, "Role")).toHaveText("Distributor");
    await expect(row(page, "Drop-off points")).toHaveText("None set");
    await expect(row(page, "Username")).toHaveText("vichea");
    await expect(main(page)).toContainText("Contact IT staff.");
    expect(await main(page).innerText()).not.toMatch(/[A-Z]+\.[A-Z]+/);
  });

  test("the language changes every screen, and stays after a reload", async ({ page, baseURL }) => {
    await page.goto("/items");
    await expect(main(page)).toContainText("Morning glory");
    await tabs(page).getByRole("link", { name: "Account" }).click();
    await expect(page.getByRole("radio", { name: "English" })).toBeChecked();
    await main(page).getByText("ភាសាខ្មែរ").click();
    await expect(title(page)).toHaveText("គណនី");
    await expect(page.getByRole("radio", { name: "ភាសាខ្មែរ" })).toBeChecked();
    await expect(page).toHaveURL(`${baseURL}/account`);
    await expect(page.locator("html")).toHaveAttribute("lang", "km");
    // Also what comes from the server, and the screen that was open before.
    await expect(main(page)).toContainText("តំណាងចែកចាយ");
    await page.getByRole("navigation").getByRole("link", { name: "ទំនិញ" }).click();
    await expect(main(page)).toContainText("ត្រកួន");
    await page.reload();
    await expect(main(page)).toContainText("ត្រកួន");

    await page.goto("/account");
    await main(page).getByText("English").click();
    await expect(title(page)).toHaveText("Account");
    await page.reload();
    await expect(title(page)).toHaveText("Account");
  });

  test("signing out asks first", async ({ page }) => {
    await page.goto("/account");
    await button(page, "Sign out").click();
    await sheet(page).getByRole("button", { name: "Stay here" }).click();
    await expect(sheet(page)).toBeHidden();
    await button(page, "Sign out").click();
    await expect(sheet(page)).toBeVisible();
    // The phone's back button only closes the question.
    await page.goBack();
    await expect(sheet(page)).toBeHidden();
    await expect(title(page)).toHaveText("Account");

    await signOut(page);
    // The session is gone, also for a page that is opened by its address.
    await page.goto("/account");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("the next person sees nothing of the last one, not even for a moment", async ({ page }) => {
    await page.goto("/account");
    await expect(main(page)).toContainText("Vichea");
    await signOut(page);
    await slowDown(page, 1000);
    const seen: string[] = [];
    await page.exposeFunction("seen", (text: string) => seen.push(text));
    await page.evaluate(() => {
      const look = () => (window as unknown as { seen: (text: string) => void }).seen(document.body.textContent ?? "");
      new MutationObserver(look).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    await signInOnPage(page, "dropoff-both");
    await tabs(page).getByRole("link", { name: "Account" }).click();
    await expect(row(page, "Username")).toHaveText("chenda");
    // The list of test people on the sign-in page names everyone, so it does not count.
    const later = seen.filter((text) => !Object.values(names).every((name) => text.includes(name)));
    expect(later.length).toBeGreaterThan(0);
    expect(later.filter((text) => /vichea|Distributor/i.test(text))).toEqual([]);
  });
});

test.describe("drop-off staff at both points", () => {
  test.use({ person: "dropoff-both" });
  test("see each of their points", async ({ page }) => {
    await page.goto("/account");
    await expect(row(page, "Drop-off points")).toContainText("Sen Sok");
    await expect(row(page, "Drop-off points")).toContainText(/Phnom/);
  });
});
