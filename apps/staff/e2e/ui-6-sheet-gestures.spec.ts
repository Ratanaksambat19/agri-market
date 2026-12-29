import type { Page } from "@playwright/test";
import { button, expect, test, title } from "./fixtures";

// What only a browser can prove about sheets: fingers, the back button and the focus. On the gallery pages.
test.use({ viewport: { width: 360, height: 740 }, language: "km" });

const sheet = (page: Page) => page.getByRole("dialog");
const top = async (page: Page) => (await sheet(page).boundingBox())!.y;
const scrolled = (page: Page) => sheet(page).evaluate((dialog) => Math.max(...[...dialog.querySelectorAll("*")].map((box) => box.scrollTop)));
/** It has stopped moving, and takes taps. */
const stopped = async (page: Page) => {
  await expect(sheet(page)).not.toHaveAttribute("data-opening");
  await sheet(page).evaluate(async (dialog) => void (await Promise.all(dialog.getAnimations().map(({ finished }) => finished))));
};

async function open(page: Page, component: "Sheet" | "ConfirmSheet", name: string) {
  await page.goto("/dev/ui");
  await page.getByRole("link", { name: component, exact: true }).click();
  await expect(title(page)).toHaveText(component);
  // A screen that slides in takes no taps.
  await page.waitForTimeout(400);
  await page.getByRole("button", { name, exact: true }).click();
  await expect(sheet(page)).toBeVisible();
  await stopped(page);
}

type Point = [x: number, y: number];
/** Real fingers. */
async function fingers(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", ...points: Point[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const drag = async (from: Point, ...way: Point[]) => {
    await touch("touchStart", from);
    let [x, y] = from;
    for (const [toX, toY] of way) {
      for (let step = 1; step <= 12; step++) await touch("touchMove", [x + ((toX - x) * step) / 12, y + ((toY - y) * step) / 12]);
      [x, y] = [toX, toY];
    }
  };
  /** In three moves, without a rest. */
  const flick = async ([x, y]: Point, distance: number) => {
    await touch("touchStart", [x, y]);
    for (let step = 1; step <= 3; step++) await touch("touchMove", [x, y + (distance * step) / 3]);
    await touch("touchEnd");
  };
  /** A finger that rests before it lifts is no flick. */
  const letGo = async (rest = 150) => {
    await page.waitForTimeout(rest);
    await touch("touchEnd");
  };
  return { touch, drag, flick, letGo };
}

test("a sheet follows the finger, and closes when let go far enough", async ({ page }) => {
  await open(page, "Sheet", "Long, scrolls inside");
  const { touch, drag, flick, letGo } = await fingers(page);
  const start = await top(page);
  const height = 740 - start;

  // From the grip, less than 30%: back in its place.
  await drag([180, start + 15], [185, start + 15 + height * 0.25]);
  expect(await top(page)).toBeGreaterThan(start + height * 0.2);
  await letGo();
  await expect.poll(() => top(page)).toBe(start);

  // A cancelled touch, such as a phone call, and a second finger close nothing, however far.
  await drag([180, start + 100], [180, start + 100 + height * 0.5]);
  await touch("touchCancel");
  await expect.poll(() => top(page)).toBe(start);
  await drag([180, start + 100], [180, start + 100 + height * 0.5]);
  await touch("touchStart", [180, start + 100 + height * 0.5], [100, start + 50]);
  await touch("touchMove", [180, 735], [100, start + 90]);
  await touch("touchEnd");
  await expect.poll(() => top(page)).toBe(start);

  // Sideways moves nothing.
  await drag([60, start + 100], [300, start + 140], [300, start + 400]);
  expect(await top(page)).toBe(start);
  await letGo();

  // From the content, past 30%.
  await drag([180, start + 100], [180, start + 100 + height * 0.45]);
  await letGo();
  await expect(sheet(page)).toHaveCount(0);
  await expect(title(page)).toHaveText("Sheet");
  // The next time it is in its place again.
  await button(page, "Long, scrolls inside").click();
  await stopped(page);
  expect(await top(page)).toBe(start);

  // A quick flick is enough.
  await flick([180, start + 100], 110);
  await expect(sheet(page)).toHaveCount(0);
});

test("a long sheet scrolls up and down without closing", async ({ page }) => {
  await open(page, "Sheet", "Long, scrolls inside");
  const { drag, flick, letGo } = await fingers(page);
  const start = await top(page);

  await drag([180, 600], [180, 300]);
  await letGo();
  expect(await scrolled(page)).toBeGreaterThan(200);
  // Back to the top and far past it, in one move.
  await drag([180, 200], [180, 730]);
  expect(await top(page)).toBe(start);
  await letGo();
  await expect.poll(() => scrolled(page)).toBe(0);
  // In quick strokes. The last one starts right after the top is reached.
  await drag([180, 600], [180, 300]);
  await letGo();
  for (let stroke = 1; stroke <= 4; stroke++) await flick([180, 250], 300);
  await page.waitForTimeout(500);
  expect(await scrolled(page)).toBe(0);
  expect(await top(page)).toBe(start);
  // Up and then down past the top, in one move.
  await drag([180, 500], [180, 350], [180, 730]);
  expect(await top(page)).toBe(start);
  await letGo();
  await expect(sheet(page)).toBeVisible();

  // The grip works from anywhere in the content.
  await drag([180, 600], [180, 300]);
  await letGo();
  await drag([180, start + 15], [180, start + 400]);
  await letGo();
  await expect(sheet(page)).toHaveCount(0);
});

test("a swipe on a text field does nothing, and one on a checkbox or a button does not press it", async ({ page }) => {
  await open(page, "Sheet", "Fields, and a sheet over it");
  const { drag, letGo } = await fingers(page);
  const start = await top(page);
  const field = (await page.getByRole("textbox").boundingBox())!;
  await drag([180, field.y + 10], [180, 730]);
  expect(await top(page)).toBe(start);
  await letGo();
  const tick = page.getByRole("checkbox");
  const box = (await tick.boundingBox())!;
  await drag([box.x + 12, box.y + 12], [box.x + 12, box.y + 62]);
  expect(await top(page)).toBeGreaterThan(start + 30);
  await letGo();
  await expect.poll(() => top(page)).toBe(start);
  await expect(tick).not.toBeChecked();
  const another = (await button(page, "Open another sheet").boundingBox())!;
  await drag([180, another.y + 10], [180, another.y + 60]);
  expect(await top(page)).toBeGreaterThan(start + 30);
  await letGo();
  await expect.poll(() => top(page)).toBe(start);
  await expect(sheet(page)).toHaveCount(1);
});

test("a long sheet above the keyboard stays below the phone's own bar at the top", async ({ page }) => {
  await open(page, "Sheet", "Long, scrolls inside");
  // What useKeyboard and the phone say.
  await page.evaluate(() => {
    const { style } = document.documentElement;
    for (const [name, value] of [["--visible-height", "400px"], ["--visible-bottom", "340px"], ["--safe-top", "50px"]]) style.setProperty(name, value);
  });
  expect(await sheet(page).boundingBox()).toMatchObject({ y: 50, height: 350 });
});

test("a double tap on what opens a sheet presses nothing in the sheet, and does not close it", async ({ page }) => {
  await open(page, "ConfirmSheet", "Short");
  const confirm = (await button(page, "លុប").boundingBox())!;
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  const opener = button(page, "Short");
  // Under the finger there will be the button of the sheet, and then the backdrop.
  for (const y of [confirm.y + confirm.height / 2, 60]) {
    await opener.evaluate((one, y) => Object.assign(one.style, { position: "fixed", left: 0, top: `${y - 20}px`, zIndex: 1 }), y);
    for (let tap = 1; tap <= 4; tap++) {
      await page.touchscreen.tap(180, y);
      await page.waitForTimeout(40);
    }
    await stopped(page);
    await expect(sheet(page)).toBeVisible();
    // Not saving: the button does not spin.
    await expect(button(page, "លុប")).toBeEnabled();
    await page.goBack();
    await expect(sheet(page)).toHaveCount(0);
  }
});

test("the back button closes the sheet, and then leaves the screen", async ({ page }) => {
  await open(page, "Sheet", "Short");
  const opener = button(page, "Short");
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(title(page)).toHaveText("Sheet");
  await expect(opener).toBeFocused();

  // Closed by a button: going back once leaves the screen. Forward finds no closed sheet.
  await opener.click();
  await sheet(page).getByText("បិទ").click();
  await expect(sheet(page)).toHaveCount(0);
  await page.goBack();
  await expect(title(page)).toHaveText("@agri/ui");
  await page.goForward();
  await expect(title(page)).toHaveText("Sheet");

  // A sheet over a sheet.
  await page.waitForTimeout(400);
  await button(page, "Fields, and a sheet over it").click();
  await button(page, "Open another sheet").click();
  await expect(sheet(page)).toHaveCount(2);
  await page.goBack();
  await expect(sheet(page)).toHaveCount(1);
  await expect(button(page, "Open another sheet")).toBeFocused();
  // One closes and another opens at the same time. The focus still finds its way back.
  await button(page, "Change to another sheet").click();
  await expect(sheet(page)).toHaveCount(1);
  await expect(sheet(page)).toHaveAccessibleName("ម៉ោងបិទ");
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(button(page, "Fields, and a sheet over it")).toBeFocused();
  await page.goBack();
  await expect(title(page)).toHaveText("@agri/ui");
});

test("a reload with an open sheet leaves nothing behind", async ({ page }) => {
  await open(page, "Sheet", "Short");
  await page.reload();
  await expect(title(page)).toHaveText("Sheet");
  await expect(button(page, "Short")).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.history.state.agriSheets ?? 0)).toBe(0);
  await page.goBack();
  await expect(title(page)).toHaveText("@agri/ui");
});

test("nothing closes a confirm sheet while it is saving", async ({ page }) => {
  await open(page, "ConfirmSheet", "Short");
  const { drag, letGo } = await fingers(page);
  const start = await top(page);
  await button(page, "លុប").click();
  await expect(button(page, "រក្សាទុក")).toBeDisabled();
  await drag([180, start + 15], [180, 735]);
  await letGo(0);
  await page.touchscreen.tap(180, 50);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.goBack();
  await page.goBack();
  await expect(sheet(page)).toBeVisible();
  expect(await top(page)).toBe(start);
  // The screen closes it when it is done. Going back then leaves the screen.
  await expect(sheet(page)).toHaveCount(0);
  await expect(title(page)).toHaveText("ConfirmSheet");
  await page.goBack();
  await expect(title(page)).toHaveText("@agri/ui");
});

for (const [name, before] of [
  ["Then closes and opens a page", "ConfirmSheet"],
  ["Then opens a page", "ConfirmSheet"],
  ["Then opens a page, and forgets to stop saving", "ConfirmSheet"],
  ["Then replaces this page", "@agri/ui"],
]) {
  test(`${name}, and going back finds the right one`, async ({ page }) => {
    await open(page, "ConfirmSheet", name);
    await button(page, "លុប").click();
    await expect(title(page)).toHaveText("Card");
    await expect(page).toHaveURL(/\/dev\/ui\/Card$/);
    // Late steps through the history would show by now.
    await page.waitForTimeout(700);
    await expect(page).toHaveURL(/\/dev\/ui\/Card$/);
    await page.goBack();
    await expect(title(page)).toHaveText(before);
    await expect(sheet(page)).toHaveCount(0);
    if (before === "@agri/ui") return;
    await page.goBack();
    await expect(title(page)).toHaveText("@agri/ui");
  });
}

test("the back button asks about unsaved changes, and the answer counts", async ({ page }) => {
  await page.goto("/dev/ui/Card");
  await page.locator("header a").click();
  await page.getByRole("link", { name: "ConfirmSheet", exact: true }).click();
  await expect(title(page)).toHaveText("ConfirmSheet");
  const note = page.getByRole("textbox");
  await note.fill("abc");
  // Stay, in three ways, and it asks again each time.
  for (const stay of [
    () => button(page, "នៅទីនេះ").click(),
    () => page.goBack(),
    () => page.keyboard.press("Escape"),
  ]) {
    await page.goBack();
    await expect(sheet(page)).toHaveAccessibleName("ចាកចេញដោយមិនរក្សាទុក?");
    // The entries of both are there again.
    await expect.poll(() => page.evaluate(() => window.history.state.agriSheets)).toBe(2);
    await stay();
    await expect(sheet(page)).toHaveCount(0);
    await expect(title(page)).toHaveText("ConfirmSheet");
    await expect(note).toHaveValue("abc");
    await expect.poll(() => page.evaluate(() => window.history.state.agriSheets)).toBe(1);
  }
  // Nothing to lose any more: back leaves at once.
  await note.fill("");
  await page.goBack();
  await expect(title(page)).toHaveText("@agri/ui");

  // Leave.
  await page.getByRole("link", { name: "ConfirmSheet", exact: true }).click();
  await expect(title(page)).toHaveText("ConfirmSheet");
  await note.fill("abc");
  await page.goBack();
  await button(page, "ចាកចេញ").click();
  await expect(title(page)).toHaveText("@agri/ui");
  // Late steps through the history would show by now.
  await page.waitForTimeout(700);
  await expect(page).toHaveURL(/\/dev\/ui$/);
  // The form is not in the way of the next steps back: once for the list before it, once for what was before that.
  await page.goBack();
  await expect(page).toHaveURL(/\/dev\/ui$/);
  await page.goBack();
  await expect(title(page)).toHaveText("Card");
});
