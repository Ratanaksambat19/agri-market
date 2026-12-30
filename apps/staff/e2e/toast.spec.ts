import { button, expect, test } from "./fixtures";

// Only the browser knows what is on top, and what a screen reader can reach.
test.use({ viewport: { width: 360, height: 740 }, language: "km" });

test("a toast shows over an open sheet, and a screen reader hears it", async ({ page }) => {
  await page.goto("/dev/ui/Toast");
  await button(page, "Short").click();
  const toast = page.getByRole("status").filter({ hasText: "បានរក្សាទុក" });
  await expect(toast).toBeVisible();
  const place = await toast.boundingBox();
  // A sheet that covers the whole screen, on its way up.
  await page.evaluate(() => {
    const sheet = document.body.appendChild(document.createElement("dialog"));
    sheet.style.cssText = "width: 100%; height: 100%; max-width: none; max-height: none; overflow: hidden; transform: translateY(300px)";
    sheet.showModal();
  });
  // By its role: the browser leaves out what a sheet makes inert.
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText("បានរក្សាទុក");
  expect(await toast.boundingBox()).toEqual(place);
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
