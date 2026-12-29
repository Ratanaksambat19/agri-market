import { expect, test } from "./fixtures";

// What only a browser can prove about the offline bar: the phone's own events, its place, and React Query with it.
test.use({ viewport: { width: 360, height: 740 }, person: "distributor", requestsFail: true });

test("the offline bar shows within a second, covers nothing, and coming back loads the open list again", async ({ page, context }) => {
  await page.goto("/sales");
  await expect(page.getByText("SO-0031").first()).toBeVisible();
  // "main" of this screen. Next.js keeps others in the page, hidden.
  const main = page.getByRole("main");
  const header = page.locator("header").filter({ visible: true });
  const before = (await main.boundingBox())!;

  await context.setOffline(true);
  const bar = page.getByText("You are offline").filter({ visible: true });
  await expect(bar).toBeVisible({ timeout: 1000 });
  const box = (await bar.boundingBox())!;
  const above = (await header.boundingBox())!;
  const after = (await main.boundingBox())!;
  expect(box.y).toBe(above.y + above.height);
  expect(after.y).toBe(box.y + box.height);
  expect(after.y + after.height).toBe(before.y + before.height);
  // The old list stays.
  await expect(page.getByText("SO-0031").first()).toBeVisible();

  const refreshed = page.waitForResponse((answer) => /\/api\/v1\/staff\/sales(\?|$)/.test(answer.url()) && answer.ok(), { timeout: 3000 });
  await context.setOffline(false);
  await expect(bar).toHaveCount(0, { timeout: 1000 });
  await refreshed;
});
