import { expect, test } from "./fixtures";

// Only what needs a real keyboard and layout. The rest is in packages/ui/src.
test.use({ viewport: { width: 360, height: 740 }, language: "km" });

test("numbers: a decimal, a Khmer digit in the middle, a paste, and a keyboard that builds words", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/dev/ui/NumberField");
  const price = page.getByLabel("តម្លៃ").first();
  const value = (number: number) => expect(page.getByText(`value: ${number}. `)).toBeVisible();

  // The tap selects 3000, so typing replaces it.
  await price.tap();
  await page.keyboard.type("2.5");
  await expect(price).toHaveValue("2.");
  await value(2);

  await price.fill("3000");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("៥៦");
  await expect(price).toHaveValue("305600");
  await value(305600);

  await page.evaluate(() => navigator.clipboard.writeText("3 000៛"));
  await price.selectText();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(price).toHaveValue("3000");
  await value(3000);

  await price.fill("");
  const keyboard = await context.newCDPSession(page);
  for (const text of ["៤", "៤០"]) await keyboard.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
  await keyboard.send("Input.insertText", { text: "៤០" });
  await expect(price).toHaveValue("40");
  await value(40);
});

test("no field makes an iPhone zoom, and Khmer is not cut", async ({ page }) => {
  for (const name of ["TextField", "NumberField", "SelectField"]) {
    await page.goto(`/dev/ui/${name}`);
    const fields = page.getByRole("main").locator("input, textarea, select");
    await expect(fields.first()).toBeVisible();
    const sizes = await fields.evaluateAll((all) => all.map((field) => parseFloat(getComputedStyle(field).fontSize)));
    expect(Math.min(...sizes), name).toBeGreaterThanOrEqual(16);
  }
  await page.goto("/dev/ui/TextField");
  const goods = page.getByRole("main").locator("textarea").first();
  await expect(goods).toHaveValue("ត្រកួន");
  // An <input> cuts at the line of text. This box has 11 px below it, and nothing to scroll.
  const [hidden, room] = await goods.evaluate((box) => [box.scrollHeight - box.clientHeight, parseFloat(getComputedStyle(box).paddingBottom)]);
  expect([hidden, room]).toEqual([0, 11]);
});

test("long text shows all of its lines on a phone that does not know field-sizing", async ({ page }) => {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS) as (...query: string[]) => boolean;
    CSS.supports = (...query: string[]) => !query.join().includes("field-sizing") && supports(...query);
    document.addEventListener("DOMContentLoaded", () => {
      document.head.append(Object.assign(document.createElement("style"), { textContent: "textarea { field-sizing: fixed !important }" }));
    });
  });
  await page.goto("/dev/ui/TextField");
  const all = page.getByRole("main").locator("textarea");
  await expect(all.first()).toBeVisible();
  const hidden = () => all.evaluateAll((boxes) => boxes.map((box) => box.scrollHeight - box.clientHeight).filter((px) => px > 0));
  const height = async () => (await all.first().boundingBox())!.height;
  await expect.poll(hidden).toEqual([]);
  // One line, more lines, and one again.
  expect(await height()).toBe(48);
  await all.first().fill("ត្រកួនស្រស់ពីសហគមន៍កសិកម្ម".repeat(4));
  expect(await height()).toBeGreaterThan(90);
  expect(await hidden()).toEqual([]);
  // The phone turns.
  await page.setViewportSize({ width: 300, height: 740 });
  await expect.poll(hidden).toEqual([]);
  await all.first().fill("ត្រកួន");
  expect(await height()).toBe(48);
});
