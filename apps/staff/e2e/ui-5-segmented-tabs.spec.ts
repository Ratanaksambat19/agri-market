import type { Page } from "@playwright/test";
import { expect, test, title } from "./fixtures";

// What only the real router can prove about tabs in the address. On the gallery page.
test.use({ viewport: { width: 360, height: 740 }, language: "km" });

const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Orders" }).getByRole("tab", { name });

for (const [chosen, param, other] of [
  ["តាមអ្នកទិញ", "buyer", "តាមទំនិញ"],
  ["តាមទំនិញ", "item", "តាមអ្នកទិញ"],
]) {
  test(`the tab "${param}" is still chosen after leaving the screen and coming back`, async ({ page }) => {
    const isChosen = async () => {
      await expect(title(page)).toHaveText("SegmentedTabs");
      await expect(tab(page, chosen)).toHaveAttribute("aria-selected", "true");
      await expect(tab(page, other)).toHaveAttribute("aria-selected", "false");
    };
    await page.goto("/dev/ui");
    await page.getByRole("link", { name: "SegmentedTabs" }).click();
    // The other one first, so the last choice counts and not the first tab.
    await tab(page, other).click();
    await tab(page, chosen).click();
    await expect(page).toHaveURL(new RegExp(`\\?tab=${param}$`));
    await isChosen();

    // The back button of the screen, then a link without the tab in its address.
    await page.locator("header a").click();
    await expect(title(page)).toHaveText("@agri/ui");
    await page.getByRole("link", { name: "SegmentedTabs" }).click();
    await isChosen();

    // The phone's own back button. Choosing tabs made no steps of its own.
    await page.goBack();
    await expect(title(page)).toHaveText("@agri/ui");
    await page.goForward();
    await isChosen();

    await tab(page, chosen).click();
    await page.reload();
    await isChosen();
  });
}
