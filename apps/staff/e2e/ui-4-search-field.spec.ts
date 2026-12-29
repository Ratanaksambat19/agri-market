import { expect, test } from "./fixtures";

// Only what needs a real keyboard and layout. The rest is in packages/ui/src/SearchField.test.tsx.
test.use({ viewport: { width: 360, height: 740 }, language: "km" });

test("typing Khmer filters 100 rows at once", async ({ page }) => {
  await page.goto("/dev/ui/SearchField");
  const example = page.locator("section").last();
  const search = example.getByRole("searchbox", { name: "ស្វែងរកទំនិញ" });
  await expect(example).toContainText("Found: 100");
  await search.tap();
  // The number of rows on the screen in the first picture after each key.
  const counts: number[] = [];
  for (const key of "ត្រកួន") {
    await page.keyboard.insertText(key);
    counts.push(await example.evaluate((all) => new Promise<number>((done) => requestAnimationFrame(() => done(all.querySelectorAll(".rounded-card").length)))));
  }
  // The names are ត្រកួន, ត្រសក់, ត្រប់, a long one that starts with ត្រកួន, and others with ត or ក.
  expect(counts.at(-1)).toBe(20);
  expect(counts).toEqual([...counts].sort((a, b) => b - a));

  await page.keyboard.press("Enter");
  await expect(search).not.toBeFocused();
  await example.getByRole("button").tap();
  await expect(search).toBeFocused();
  await expect(example).toContainText("Found: 100");
});
