import { expect, test } from "./fixtures";

test("the header has room for its two lines with text of 200%", async ({ page }) => {
  await page.goto("/dev/ui/ScreenLayout");
  const header = page.locator("header").filter({ has: page.locator("p") });
  const cut = () =>
    header.evaluate((box) => {
      const [title, subtitle] = [box.querySelector("h1")!, box.querySelector("p")!].map((line) => line.getBoundingClientRect());
      const { top, bottom } = box.getBoundingClientRect();
      return title.top < top || subtitle.bottom > bottom;
    });
  expect(await cut()).toBe(false);
  expect((await header.boundingBox())!.height).toBe(61);
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  expect(await cut()).toBe(false);
});
