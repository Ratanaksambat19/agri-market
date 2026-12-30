import type { Page } from "@playwright/test";
import { button, expect, test, title } from "./fixtures";

const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const rows = (page: Page) => main(page).getByRole("listitem");
const tab = (page: Page, name: RegExp) => main(page).getByRole("tab", { name });
const SEN_SOK = /^Sen Sok 29$/;
const PHNOM_PENH = /Phnom.* 23$/;

test.describe("someone who may download", () => {
  test.use({ person: "distributor", scenario: "day1-closed" });

  test("sees one tab for each drop-off point, with what to pack for each buyer", async ({ page }) => {
    await page.goto("/sales/SO-0031/sorting");
    await expect(title(page)).toHaveText("Sort by buyer");
    await expect(main(page).getByRole("tab")).toHaveCount(2);
    await expect(tab(page, SEN_SOK)).toHaveAttribute("aria-selected", "true");
    await expect(rows(page)).toHaveCount(29);
    await expect(rows(page).filter({ hasText: "0147 Dara" })).toHaveText(
      /0147 Dara\s*Morning glory 2,\s*Long beans 1,\s*Cucumber 2\s*5 packs/,
    );

    await tab(page, PHNOM_PENH).click();
    await expect(rows(page)).toHaveCount(23);
    await expect(rows(page).first()).toContainText("0097 Socheat");
    await expect(page).toHaveURL(/\?point=phnom_penh$/);
    await page.reload();
    await expect(tab(page, PHNOM_PENH)).toHaveAttribute("aria-selected", "true");
  });

  test("the file is for the tab that is open, and only the pressed button is busy", async ({ page }) => {
    await page.route("**/exports", async (route) => {
      await new Promise((done) => setTimeout(done, 700));
      await route.continue();
    });
    await page.goto("/sales/SO-0031/sorting");
    for (const [name, other, format] of [["Excel", "PDF", "XLSX"], ["PDF", "Excel", "PDF"]]) {
      for (const [point, pointId] of [[SEN_SOK, "sen_sok"], [PHNOM_PENH, "phnom_penh"]] as const) {
        await tab(page, point).click();
        await expect(tab(page, point)).toHaveAttribute("aria-selected", "true");
        const sent = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/exports"));
        const file = page.waitForEvent("download");
        await button(page, name).click();
        expect((await sent).postDataJSON()).toEqual({ type: "SORTING_LIST", format, pointId });
        await expect(button(page, name)).toBeDisabled();
        await expect(button(page, other)).toBeEnabled();
        const ending = `${pointId.replace("_", "-")}.${format.toLowerCase()}`;
        expect((await file).suggestedFilename()).toBe(`SO-0031-sorting-${ending}`);
      }
    }
  });

  test("is easy to read: 16 px, nothing cut, and a number stays with its item", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/sales/SO-0031/sorting");
    await expect(rows(page)).toHaveCount(29);
    const problems = await main(page).getByRole("list").evaluate((list) => {
      const found: string[] = [];
      for (const one of list.querySelectorAll<HTMLElement>("li *")) {
        if (parseFloat(getComputedStyle(one).fontSize) < 16) found.push(`small: ${one.textContent}`);
        if (one.scrollWidth > one.clientWidth && one.clientWidth > 0) found.push(`cut: ${one.textContent}`);
        // One line is 24 px high.
        if (getComputedStyle(one).display === "inline-block" && one.offsetHeight > 24) found.push(`split: ${one.textContent}`);
      }
      return found;
    });
    expect(problems).toEqual([]);
  });

  test.describe("when requests fail", () => {
    test.use({ requestsFail: true });

    test("a file that fails says so, but not on the other tab", async ({ page }) => {
      await page.goto("/sales/SO-0031/sorting");
      await page.route("**/exports", (route) => route.abort());
      await button(page, "Excel").click();
      const warning = page.getByRole("alert").filter({ hasText: "could not be downloaded" });
      await expect(warning).toBeVisible();
      await tab(page, PHNOM_PENH).click();
      await expect(warning).toHaveCount(0);
    });

    test("the list can be tried again", async ({ page }) => {
      await page.route("**/sorting-list", (route) => route.fulfill({ status: 400, json: { code: "INVALID_INPUT" } }));
      await page.goto("/sales/SO-0031/sorting");
      await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
      await expect(button(page, /Excel|PDF/)).toHaveCount(0);
      await page.unrouteAll();
      await button(page, "Try again").click();
      await expect(rows(page)).toHaveCount(29);
    });
  });
});

test.describe("someone who may only look", () => {
  test.use({ person: "viewer", scenario: "day2" });
  test("sees the list, without buttons or an empty bar below it", async ({ page }) => {
    await page.goto("/sales/SO-0031/sorting");
    await expect(rows(page)).toHaveCount(29);
    await expect(button(page, /Excel|PDF/)).toHaveCount(0);
    const box = (await main(page).boundingBox())!;
    expect(box.y + box.height).toBe(844);
  });
});

test.describe("a sale without orders", () => {
  test.use({ person: "distributor" });
  test("says so", async ({ page }) => {
    const draft = "/api/v1/staff/sales/SO-0033";
    const headers = { Authorization: "Bearer distributor" };
    const { version } = await (await page.request.get(draft, { headers })).json();
    expect((await page.request.post(`${draft}/publish`, { headers, data: { version } })).ok()).toBe(true);
    expect((await page.request.post("/__mock/close-sale", { data: { saleNumber: "SO-0033" } })).ok()).toBe(true);
    await page.goto("/sales/SO-0033/sorting");
    await expect(page.getByRole("heading", { name: "No orders" })).toBeVisible();
    await expect(button(page, /Excel|PDF/)).toHaveCount(0);
  });
});
