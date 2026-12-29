import { expect, test } from "./fixtures";

// What only a browser can prove about option buttons: keys, sizes, and what a screen reader gets. On the gallery page.
test.use({ viewport: { width: 360, height: 740 }, language: "km" });

test("option buttons work with arrow keys, and say the group, the option and whether it is chosen", async ({ page }) => {
  await page.goto("/dev/ui/OptionButtons");
  const group = page.getByRole("group", { name: "វិធីបង់ប្រាក់" }).first();
  const cash = group.getByRole("radio", { name: "សាច់ប្រាក់" });
  const khqr = group.getByRole("radio", { name: "KHQR" });
  await expect(group).toMatchAriaSnapshot(`
    - group "វិធីបង់ប្រាក់":
      - radio "សាច់ប្រាក់"
      - radio "KHQR"
  `);
  await expect(group.getByRole("radio", { checked: true })).toHaveCount(0);

  await cash.focus();
  await page.keyboard.press("ArrowRight");
  await expect(khqr).toBeFocused();
  await expect(khqr).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(cash).toBeChecked();
  await expect(khqr).not.toBeChecked();
  // The other group with the same name is still as it was.
  await expect(page.getByRole("group", { name: "វិធីបង់ប្រាក់" }).nth(1).getByRole("radio", { name: "KHQR" })).toBeChecked();

  await group.getByText("KHQR").tap();
  await expect(khqr).toBeChecked();
});

test("option buttons are large, and long text stays inside", async ({ page }) => {
  await page.goto("/dev/ui/OptionButtons");
  await expect(page.getByRole("radio").first()).toBeVisible();
  const sizes = await page.locator("fieldset label").evaluateAll((labels) =>
    labels.map((label) => ({
      height: label.getBoundingClientRect().height,
      right: label.getBoundingClientRect().right,
      fits: label.scrollWidth <= label.clientWidth && label.scrollHeight <= label.clientHeight,
    })),
  );
  expect(sizes.length).toBeGreaterThan(10);
  expect(sizes.filter(({ height, right, fits }) => height < 52 || right > 344 || !fits)).toEqual([]);
});
