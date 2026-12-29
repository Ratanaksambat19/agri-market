import { expect, test } from "./fixtures";

// Only what needs a real layout. The rest is in packages/ui/src/Button.test.tsx.
test.use({ viewport: { width: 360, height: 740 }, language: "km" });

test("ten quick taps send once, and nothing moves when the spinner appears", async ({ page }) => {
  await page.goto("/dev/ui/Button");
  const example = page.locator("section").filter({ hasText: "Tap ten times quickly" });
  const buttons = example.getByRole("button");
  await expect(buttons).toHaveCount(3);

  await buttons.last().scrollIntoViewIfNeeded();

  // Where each button and its text are. The last one has two lines of Khmer.
  const places = () =>
    buttons.evaluateAll((all) =>
      all.map((button) => {
        const text = document.createRange();
        text.selectNodeContents(button.lastElementChild!.lastChild!);
        return [button, text].map((part) => part.getBoundingClientRect().toJSON());
      }),
    );
  const before = await places();
  expect(before[2][1].height).toBeGreaterThan(40);

  const box = before[0][0];
  for (let i = 0; i < 10; i++) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(buttons.first()).toBeDisabled();
  await expect(example).toContainText("Sent: 1");
  expect(await places()).toEqual(before);

  await expect(buttons.first()).toBeEnabled();
  await expect(example).toContainText("Sent: 1");
});
