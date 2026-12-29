import { expect, test } from "./fixtures";

// Only what needs a real finger, layout and accessibility tree. The rest is in packages/ui/src/CheckRow.test.tsx.
test.use({ viewport: { width: 360, height: 740 }, language: "km" });

test("no tap at the end ticks the row, and a screen reader hears the item only", async ({ page }) => {
  await page.goto("/dev/ui/CheckRow");
  const row = page.locator("section").first().locator("label").nth(1).locator("..");
  const checkbox = row.getByRole("checkbox", { name: "Morning glory 3,000 ៛/គីឡូ", exact: true });
  await expect(checkbox).not.toBeChecked();

  // All over the end, also between the box and its unit.
  const end = (await row.locator("> div").boundingBox())!;
  for (const x of [1, 40, 84, end.width - 2]) {
    for (const y of [1, end.height / 2, end.height - 1]) await page.touchscreen.tap(end.x + x, end.y + y);
  }
  const kg = row.getByRole("textbox", { name: "Morning glory", exact: true });
  await kg.tap();
  await page.keyboard.type("7 ");
  await expect(kg).toHaveValue("7");
  await expect(checkbox).not.toBeChecked();

  await row.getByText("Morning glory").tap();
  await expect(checkbox).toBeChecked();
  await row.locator("img").tap();
  await expect(checkbox).not.toBeChecked();
});

test("long text stays inside the screen", async ({ page }) => {
  for (const name of ["ItemRow", "CheckRow"]) {
    await page.goto(`/dev/ui/${name}`);
    const main = page.getByRole("main");
    await expect(main.locator("section").first()).toBeVisible();
    expect(await main.evaluate((box) => box.scrollWidth - box.clientWidth), name).toBe(0);
  }
});

test("with text of 200% the number goes below the item, and covers nothing", async ({ page }) => {
  await page.goto("/dev/ui/CheckRow");
  const row = page.locator("section").first().locator("label").nth(1).locator("..");
  const parts = async () => {
    const [text, end] = [await row.getByText("Morning glory").boundingBox(), await row.locator("> div").boundingBox()];
    return { text: text!, end: end! };
  };
  const before = await parts();
  expect(before.end.x).toBeGreaterThan(before.text.x + before.text.width);

  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const { text, end } = await parts();
  expect(end.y).toBeGreaterThan(text.y + text.height);
  // Room for a word of seven letters.
  expect(text.width).toBeGreaterThan(110);
  const main = page.getByRole("main");
  expect(await main.evaluate((box) => box.scrollWidth - box.clientWidth)).toBe(0);
});
