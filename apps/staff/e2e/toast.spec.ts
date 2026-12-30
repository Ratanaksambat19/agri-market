import type { Locator } from "@playwright/test";
import { button, expect, test } from "./fixtures";

// Only the browser knows what is on top, and what a screen reader can reach.
test.use({ viewport: { width: 360, height: 740 }, language: "km" });

test("a toast shows over an open sheet, and a screen reader hears it", async ({ page }) => {
  await page.goto("/dev/ui/Toast");
  await button(page, "Short").click();
  const toast = page.getByRole("status").filter({ hasText: "បានរក្សាទុក" });
  await expect(toast).toBeVisible();
  // A sheet that covers the whole screen, on its way up.
  await page.evaluate(() => {
    const sheet = document.body.appendChild(document.createElement("dialog"));
    sheet.style.cssText = "width: 100%; height: 100%; max-width: none; max-height: none; overflow: hidden; transform: translateY(300px)";
    sheet.showModal();
  });
  // By its role: the browser leaves out what a sheet makes inert.
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText("បានរក្សាទុក");
  await expect(toast).toBeInViewport({ ratio: 1 });
  // It lets taps through, so ask for what is there as if it did not.
  const onTop = () =>
    toast.evaluate((box: HTMLElement) => {
      box.style.pointerEvents = "auto";
      const { x, y, width, height } = box.getBoundingClientRect();
      return box.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
  expect(await onTop()).toBe(true);
  await page.evaluate(() => document.querySelector("dialog")!.close());
  await expect(page.locator("body > [role=status]")).toHaveText("បានរក្សាទុក");
  expect(await onTop()).toBe(true);
});

/** The space between two things, once the message stands still. */
const gap = async (above: Locator, below: Locator) => {
  await above.locator(".toast").evaluate((box) => Promise.all(box.getAnimations().map((one) => one.finished)));
  const [top, bottom] = [(await above.boundingBox())!, (await below.boundingBox())!];
  return bottom.y - top.y - top.height;
};

test.describe("in English", () => {
  test.use({ language: "en", person: "distributor" });

  test("a message stands just above the tabs, the buttons or the sheet at the bottom", async ({ page }) => {
    const toast = page.getByRole("status").filter({ has: page.locator(".toast") });
    await page.goto("/items/new");
    await page.getByLabel("Name in Khmer").fill("ការ៉ុត");
    await page.getByLabel("Price per kg (៛)").fill("1800");
    await page.getByLabel("Usual amount (kg)").fill("25");
    await button(page, "Save and add another").click();
    await expect(toast).toBeVisible();
    // The box with the buttons has 12 px above the first one.
    expect(await gap(toast, button(page, "Save item"))).toBeGreaterThanOrEqual(20);
    expect(await gap(toast, button(page, "Save item"))).toBeLessThan(40);

    await page.goto("/sales/SO-0031");
    await button(page, "Change time").click();
    const sheet = page.getByRole("dialog");
    await sheet.getByText("16:00", { exact: true }).click();
    await button(page, "Save, closes 16:00").click();
    await expect(toast).toBeVisible();
    await expect(sheet).toHaveCount(0);
    await button(page, "Change time").click();
    await expect(sheet.getByRole("status")).toBeVisible();
    await expect.poll(() => gap(toast, sheet)).toBeGreaterThanOrEqual(8);
    await expect(toast).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");

    await page.goto("/sales/SO-0033/edit/items");
    await button(page, "Draft options").click();
    await button(page, "Delete this draft").click();
    await button(page, "Yes, delete it").click();
    await expect(page).toHaveURL(/\/sales$/);
    await expect(toast).toBeVisible();
    const tabs = page.getByRole("navigation", { name: "Main" });
    await expect.poll(() => gap(toast, tabs)).toBeGreaterThanOrEqual(8);
    expect(await gap(toast, tabs)).toBeLessThan(20);
  });
});
