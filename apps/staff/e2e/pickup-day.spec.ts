import type { Page } from "@playwright/test";
import { button, expect, test, title } from "./fixtures";

// A whole pickup day at one drop-off point, through every screen. Each screen has its own tests for the rest.

test.use({ person: "dropoff-sen-sok", scenario: "day2" });

const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const toast = (page: Page, text: string) => expect(page.locator(".toast").getByText(text)).toBeVisible();
const sheet = (page: Page) => page.getByRole("dialog");

test("the goods arrive, buyers pay with cash and KHQR, and the pickup is finished", async ({ page, baseURL }) => {
  test.setTimeout(90_000);
  const LIST = `${baseURL}/deliveries/SO-0031/sen_sok`;
  await page.goto("/deliveries");
  await page.getByRole("link", { name: "Receive goods" }).click();
  await page.getByRole("textbox", { name: "Packs counted" }).fill("121");
  await page.getByRole("button", { name: "Arrived", exact: true }).click();
  await button(page, "Arrived, send messages").click();
  await toast(page, "Arrived. 29 buyers were messaged");
  await expect(main(page)).toContainText("0 of 29 collected");

  // From the list, with cash.
  await page.getByRole("searchbox").fill("147");
  await page.getByRole("link", { name: "Hand over 0147 Dara" }).click();
  await main(page).getByText("Cash", { exact: true }).click();
  await button(page, "Received cash and handed over").click();
  await toast(page, "0147 paid, 22,300 ៛, cash");
  await expect(page).toHaveURL(LIST);
  // The list is as it was left, but up to date.
  await expect(page.getByRole("searchbox")).toHaveValue("147");
  await expect(main(page)).toContainText("1 of 29 collected");
  await expect(main(page)).toContainText(/0147 Dara.*Cash.*Paid/);

  // The next buyer, by the order number.
  await button(page, "Scan").click();
  await sheet(page).getByRole("textbox").fill("143");
  await sheet(page).getByRole("textbox").press("Enter");
  await expect(page).toHaveURL(`${baseURL}/handover/sen_sok/0143`);
  await expect(main(page)).toContainText("0143 Thida");
  // From there straight to another one. The same number closes the sheet only.
  for (const [typed, order] of [["143", "0143 Thida"], ["95", "0095 Bopha"]]) {
    await button(page, "Scan another code").click();
    await sheet(page).getByRole("textbox").fill(typed);
    await sheet(page).getByRole("textbox").press("Enter");
    await expect(sheet(page)).toHaveCount(0);
    await expect(main(page)).toContainText(order);
  }
  await main(page).getByText("KHQR", { exact: true }).click();
  await button(page, "Received KHQR and handed over").click();
  await toast(page, "0095 paid, 3,000 ៛, KHQR");
  await expect(main(page)).toContainText("2 of 29 collected");

  await page.getByRole("link", { name: "Finish pickup" }).click();
  await expect(title(page)).toHaveText("Finish pickup");
  await expect(main(page)).toContainText("2 of 29 orders collected");
  await expect(main(page)).toContainText(/Cash\s*15,500 ៛\s*KHQR\s*3,000 ៛\s*Total, cash and KHQR\s*18,500 ៛/);
  await button(page, "Finish pickup").click();
  await expect(sheet(page)).toContainText("27 orders are left");
  await button(page, "Yes, finish pickup").click();
  await toast(page, "Pickup finished");
  await expect(page).toHaveURL(`${baseURL}/deliveries`);
  await expect(main(page).getByRole("link", { name: /Mixed vegetables/ })).toContainText("Finished");
});
