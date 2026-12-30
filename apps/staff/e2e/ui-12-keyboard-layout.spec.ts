import type { Page } from "@playwright/test";
import { button, expect, test } from "./fixtures";

// A computer has no keyboard on the screen, so the page gets a visual viewport that the test can make smaller.
const KEYBOARD = 336;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const viewport = Object.assign(new EventTarget(), { covered: 0, offsetTop: 0, scale: 1 });
    Object.defineProperty(viewport, "height", { get: () => window.innerHeight - viewport.covered });
    Object.defineProperty(window, "visualViewport", { value: viewport });
  });
  await page.goto("/dev/ui/useKeyboard");
  await button(page, "បើកទម្រង់វែង").click();
});

/** `offsetTop` is how far Safari moved the page up. */
const cover = (page: Page, covered: number, offsetTop = 0) =>
  page.evaluate((next) => {
    const viewport = Object.assign(window.visualViewport!, next);
    viewport.dispatchEvent(new Event("resize"));
  }, { covered, offsetTop });

const field = (page: Page, number: number) => page.getByRole("textbox", { name: `ឈ្មោះ ${number}`, exact: true });
const save = (page: Page) => button(page, "រក្សាទុក");
const formTabs = (page: Page) => page.getByRole("navigation", { name: "Form" });
const scrolled = (page: Page) => page.getByRole("main").last().evaluate((main) => main.scrollTop);

async function edges(page: Page) {
  const [last, button] = [await field(page, 12).boundingBox(), await save(page).boundingBox()];
  return { field: [last!.y, last!.y + last!.height], button: [button!.y, button!.y + button!.height] };
}

for (const [name, open, top] of [
  ["over the page", (page: Page) => cover(page, KEYBOARD), 0],
  ["over the page, which Safari moves up", (page: Page) => cover(page, KEYBOARD, KEYBOARD), KEYBOARD],
  ["by making the window smaller", (page: Page) => page.setViewportSize({ width: 390, height: 844 - KEYBOARD }), 0],
] as const) {
  test(`the last field and the button stay above a keyboard that opens ${name}`, async ({ page }) => {
    const closed = await edges(page);
    await expect(formTabs(page)).toBeVisible();
    // Behind the bottom buttons.
    expect(closed.field[0]).toBeGreaterThan(closed.button[0]);
    await field(page, 12).evaluate((one) => one.focus({ preventScroll: true }));
    await open(page);

    await expect(formTabs(page)).toBeHidden();
    const { field: last, button: main } = await edges(page);
    // The header is 61 px high, and always at the top of what can be seen.
    expect(last[0]).toBeGreaterThan(top + 61);
    expect(last[1]).toBeLessThan(main[0]);
    expect(main[1]).toBeLessThanOrEqual(top + 844 - KEYBOARD);
    // Not moved twice: only the space below the button is left.
    expect(main[1]).toBeGreaterThan(top + 844 - KEYBOARD - 30);

    const before = await scrolled(page);
    await cover(page, 0);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(formTabs(page)).toBeVisible();
    expect((await edges(page)).button).toEqual(closed.button);
    const highest = await page.getByRole("main").last().evaluate((one) => one.scrollHeight - one.clientHeight);
    expect(await scrolled(page)).toBe(Math.min(before, highest));
  });
}

test("the next field comes into view while the keyboard stays open", async ({ page }) => {
  await field(page, 1).tap();
  await cover(page, KEYBOARD);
  const main = page.getByRole("main").last();
  for (const number of [8, 12, 5, 1]) {
    await field(page, number).evaluate((one) => one.focus({ preventScroll: true }));
    await expect.poll(async () => {
      const [box, area] = [await field(page, number).boundingBox(), await main.boundingBox()];
      return box!.y >= area!.y + 36 && box!.y + box!.height <= area!.y + area!.height;
    }, `field ${number}, with its label`).toBe(true);
  }
});
