import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { button, expect, load, test, title, type Scenario } from "./fixtures";

// QA-5. An automatic check finds about half of all problems. VoiceOver and TalkBack still need a person.

interface Screen { name: string; scenario: Scenario; path: string; open?: (page: Page) => Promise<void> }
const SCREENS: Screen[] = [
  { name: "Sales", scenario: "day1", path: "/sales" },
  { name: "New sale", scenario: "day1", path: "/sales/new" },
  { name: "Choose items", scenario: "day1", path: "/sales/SO-0033/edit/items" },
  { name: "Draft options", scenario: "day1", path: "/sales/SO-0033/edit/items", open: (page) => button(page, "Draft options").click() },
  { name: "Sale details", scenario: "day1", path: "/sales/SO-0033/edit/details" },
  { name: "Check before opening", scenario: "day1", path: "/sales/SO-0033/edit/check" },
  { name: "Open the sale", scenario: "day1", path: "/sales/SO-0033/edit/check", open: (page) => button(page, "Open and post to Telegram").click() },
  { name: "Open sale", scenario: "day1", path: "/sales/SO-0031" },
  { name: "Change closing time", scenario: "day1", path: "/sales/SO-0031", open: (page) => button(page, "Change time").click() },
  { name: "Orders by item", scenario: "day1", path: "/sales/SO-0031/orders" },
  { name: "Orders by buyer", scenario: "day1", path: "/sales/SO-0031/orders", open: (page) => page.getByText("By buyer", { exact: true }).click() },
  { name: "Items", scenario: "day1", path: "/items" },
  { name: "New item", scenario: "day1", path: "/items/new" },
  { name: "Edit item", scenario: "day1", path: "/items/it_1" },
  { name: "Account", scenario: "day1", path: "/account" },
  { name: "Closed sale", scenario: "day2", path: "/sales/SO-0031" },
  { name: "Sorting", scenario: "day2", path: "/sales/SO-0031/sorting" },
  { name: "Delivery", scenario: "day2", path: "/deliveries" },
  { name: "Scan", scenario: "day2", path: "/deliveries", open: (page) => button(page, "Scan buyer code").first().click() },
  { name: "Progress", scenario: "day2", path: "/deliveries/SO-0032" },
  { name: "Receive goods", scenario: "day2", path: "/deliveries/SO-0031/sen_sok" },
  { name: "Pickup list", scenario: "day2", path: "/deliveries/SO-0032/sen_sok" },
  { name: "Hand over", scenario: "day2", path: "/handover/sen_sok/0147" },
  { name: "Finish pickup", scenario: "day2", path: "/deliveries/SO-0032/sen_sok/finish" },
];

async function show(page: Page, { path, open }: Screen) {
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

test.use({ person: "distributor-sen-sok" });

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
