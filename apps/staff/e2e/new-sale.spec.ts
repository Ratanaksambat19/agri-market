import { expect, test, title } from "./fixtures";

// A new sale stays on the phone until step 2 has everything. The screens of STAFF-3 and STAFF-4 have their own tests.

test.use({ person: "distributor" });

test("step 2 of a new sale goes back to step 1 when no item was chosen", async ({ page, baseURL }) => {
  await page.goto("/sales/new/details");
  await expect(page).toHaveURL(`${baseURL}/sales/new`);
  await expect(title(page)).toBeVisible();
});

test("step 2 of a new sale opens when there are items, also after a reload", async ({ page, baseURL }) => {
  await page.goto("/sales/new");
  await page.evaluate(() =>
    sessionStorage.setItem("agri-new-sale", JSON.stringify({ state: { items: [{ itemId: "it_1", offeredKg: 60 }] }, version: 0 })),
  );
  await page.goto("/sales/new/details");
  await expect(title(page)).toHaveText("Sale details");
  await page.reload();
  await expect(title(page)).toHaveText("Sale details");
  await expect(page).toHaveURL(`${baseURL}/sales/new/details`);
});
