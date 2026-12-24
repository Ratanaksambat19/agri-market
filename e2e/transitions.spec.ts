import { button, expect, openSale, test } from "./fixtures";

test("screens slide forward and back, except with reduced motion", async ({ page }) => {
  // Records which slide each screen change plays on the new screen.
  await page.addInitScript(() => {
    const slides: string[] = ((window as unknown as { slides: string[] }).slides = []);
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      const transition = start(update);
      void transition.ready.then(() => {
        for (const animation of document.getAnimations() as CSSAnimation[]) {
          const target = (animation.effect as KeyframeEffect).pseudoElement ?? "";
          if (target.startsWith("::view-transition-new") && animation.animationName.startsWith("from-")) {
            slides.push(animation.animationName);
          }
        }
      }, () => {});
      return transition;
    };
  });
  const slides = () => page.evaluate(() => (window as unknown as { slides: string[] }).slides);

  await openSale(page);
  await expect.poll(async () => (await slides()).at(-1)).toBe("from-right");
  await page.getByRole("link", { name: "Back" }).click();
  await expect.poll(async () => (await slides()).at(-1)).toBe("from-left");

  const before = (await slides()).length;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button(page, "View goods").first().click();
  await expect(page).toHaveURL(/\/sales\/SO-0024$/);
  await expect(page.getByText("22 kg left")).toBeVisible();
  expect(await slides()).toHaveLength(before);
});
