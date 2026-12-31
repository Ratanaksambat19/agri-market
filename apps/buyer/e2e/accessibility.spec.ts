import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { button, choose, expect, loadScenario as load, test, type Scenario } from "./fixtures";

const title = (page: Page) => page.getByRole("heading", { level: 1 });
const BASKET = { state: { "SO-0031": { si_1: 2, si_2: 1, si_3: 2 }, "SO-0032": { si_7: 1, si_8: 2 } }, version: 0 };

// QA-5. An automatic check finds about half of all problems. VoiceOver and TalkBack still need a person.

interface Screen { name: string; scenario: Scenario; path: string; open?: (page: Page) => Promise<void>; basket?: boolean }
const SCREENS: Screen[] = [
  { name: "Sales", scenario: "day1", path: "/sales" },
  { name: "Sale", scenario: "day1", path: "/sales/SO-0031" },
  { name: "Chosen goods", scenario: "day1", path: "/sales/SO-0031", open: (page) => choose(page, "Cucumber", 2) },
  { name: "Empty basket", scenario: "day1", path: "/basket" },
  { name: "Basket", scenario: "day1", path: "/basket", basket: true },
  { name: "Menu", scenario: "day1", path: "/sales", open: (page) => button(page, "Menu").click() },
  { name: "Profile", scenario: "day1", path: "/profile" },
  { name: "Orders", scenario: "day2", path: "/orders" },
  { name: "Order", scenario: "day2", path: "/orders/0147" },
  { name: "Pickup code", scenario: "day2", path: "/orders/0147/pickup" },
  { name: "Closed sale", scenario: "day2", path: "/sales/SO-0031" },
];

async function show(page: Page, { path, open, basket }: Screen) {
  if (basket) await page.evaluate((goods) => localStorage.setItem("agri-basket-v3", JSON.stringify(goods)), BASKET);
  await page.goto(path);
  await expect(title(page), path).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(/^(Loading|កំពុងផ្ទុក)/), path).toHaveCount(0);
  if (open) await open(page);
  // Sheets and screens slide in. Half-way, their colours are not the real ones.
  await page.waitForTimeout(500);
}

/** Every serious problem on the screen, with the first place where it is. */
async function problems(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return violations
    .filter(({ impact }) => impact === "serious" || impact === "critical")
    .map(({ id, nodes }) => `${id}: ${nodes.length}x ${nodes[0].html.slice(0, 160)} ${nodes[0].any[0]?.message ?? ""}`);
}

/** Text that is cut, and anything wider than the phone. The header keeps its two lines short with "…", so it only may not grow out of its box. */
const cut = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const wide = document.documentElement.scrollWidth - window.innerWidth;
    if (wide > 1) found.push(`the page is ${wide}px too wide`);
    for (const header of document.querySelectorAll("header")) {
      if (header.checkVisibility() && [...header.querySelectorAll("h1, p")].some((one) => one.getBoundingClientRect().top < header.getBoundingClientRect().top)) found.push("the header is too low");
    }
    for (const one of document.querySelectorAll<HTMLElement>("body *")) {
      if (!one.checkVisibility() || one.closest(".sr-only, header") || !one.textContent?.trim()) continue;
      const own = [...one.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
      if (!own) continue;
      const style = getComputedStyle(one);
      const box = one.getBoundingClientRect();
      const text = one.textContent.trim().slice(0, 40);
      if (style.overflow !== "visible" && (one.scrollWidth > one.clientWidth + 1 || one.scrollHeight > one.clientHeight + 4)) found.push(`cut: ${text}`);
      else if (box.right > window.innerWidth + 1 && !one.closest("[class*=overflow-x]")) found.push(`off the side: ${text}`);
    }
    for (const field of document.querySelectorAll("input")) {
      if (field.checkVisibility() && field.value && field.scrollWidth > field.clientWidth + 1) found.push(`cut: ${field.value} in a field`);
    }
    return found;
  });

/** The steps that open a sheet look for English buttons, so Khmer only has the screens. */
const screensIn = (language: "en" | "km") => (language === "en" ? SCREENS : SCREENS.filter(({ open }) => !open));

for (const language of ["en", "km"] as const) {
  test.describe(() => {
    test.use({ language });
    test(`no serious problems on any screen, ${language}`, async ({ page }) => {
      test.setTimeout(180_000);
      let loaded: Scenario = "day1";
      const found: Record<string, string[]> = {};
      for (const screen of screensIn(language)) {
        if (screen.scenario !== loaded) await load(page, (loaded = screen.scenario));
        await show(page, screen);
        const list = await problems(page);
        if (list.length) found[screen.name] = list;
      }
      expect(found).toEqual({});
    });
  });
}

// Android makes every text larger, but not the space around it. 130% was its largest size for years, and 200% is since Android 14.
for (const [size, language] of [[130, "en"], [130, "km"], [200, "en"], [200, "km"]] as const) {
  test.describe(() => {
    test.use({ isMobile: true, language });
    test(`text of ${size}%, ${language}: nothing is cut, and nothing is wider than the phone`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.addInitScript((size) =>
        document.addEventListener("DOMContentLoaded", () => {
          const style = document.createElement("style");
          style.textContent = `html, body { text-size-adjust: ${size}% !important }`;
          document.head.append(style);
        }), size);
      let loaded: Scenario = "day1";
      const found: Record<string, string[]> = {};
      for (const screen of screensIn(language)) {
        if (screen.scenario !== loaded) await load(page, (loaded = screen.scenario));
        await show(page, screen);
        const list = await cut(page);
        if (list.length) found[screen.name] = list;
      }
      expect(found).toEqual({});
    });
  });
}

test.describe("the first screen", () => {
  test.use({ signedIn: false });
  test("no serious problems", async ({ page }) => {
    await show(page, { name: "Welcome", scenario: "day1", path: "/welcome" });
    expect(await problems(page)).toEqual([]);
  });
});
