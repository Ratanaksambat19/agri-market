import { expect, test } from "./fixtures";

test("a phone can install the app", async ({ page }) => {
  await page.goto("/sign-in");
  // As the browser reads it. It also says what is wrong with the file.
  const cdp = await page.context().newCDPSession(page);
  const { data, errors } = await cdp.send("Page.getAppManifest");
  expect(errors).toEqual([]);
  const manifest = JSON.parse(data ?? "{}");
  expect(manifest).toMatchObject({ start_url: "/", display: "standalone" });

  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  for (const src of [...manifest.icons.map((icon: { src: string }) => icon.src), apple]) {
    const answer = await page.request.get(src);
    expect(answer.headers()["content-type"], src).toBe("image/png");
  }
});
