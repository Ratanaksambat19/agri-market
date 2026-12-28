import { globSync } from "node:fs";
import { expect, test } from "./fixtures";

// Every route of the app, with something only that screen shows.
// A new route needs a line here. The next test reports one without.
const routes: Record<string, { open: string; title: string | RegExp; shows: string | RegExp }> = {
  "/welcome": { open: "/welcome", title: "Community goods", shows: "Continue with Telegram" },
  "/sales": { open: "/sales", title: "Open sales", shows: "Mixed vegetables" },
  "/sales/[number]": { open: "/sales/SO-0031", title: "Mixed vegetables", shows: "Morning glory" },
  "/basket": { open: "/basket", title: "Your basket", shows: "Your basket is empty" },
  "/orders": { open: "/orders", title: "My orders", shows: /0147/ },
  "/orders/[number]": { open: "/orders/0147", title: "Order details", shows: /0147/ },
  "/orders/[number]/pickup": { open: "/orders/0147/pickup", title: "Pickup code", shows: "0147" },
  "/profile": { open: "/profile", title: "Profile", shows: "Dara" },
  "/demo/channel": { open: "/demo/channel", title: "Community goods", shows: "See all open sales" },
  "/demo/bot": { open: "/demo/bot", title: "Community goods bot", shows: "No messages yet" },
};

test.use({ scenario: "day2" });

for (const [route, { open, title, shows }] of Object.entries(routes)) {
  // SO-0031 is still open on the first day.
  test.describe(route, () => {
    if (route.startsWith("/sales")) test.use({ scenario: "day1" });
    test("opens", async ({ page }) => {
      await page.goto(open);
      await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
      await expect(page.getByText(shows, { exact: typeof shows === "string" }).filter({ visible: true }).first()).toBeVisible();
      await expect(page).toHaveURL(open);
    });
  });
}

test("every page of the app is in the list", () => {
  const pages = globSync("src/app/**/page.tsx", { cwd: `${test.info().project.testDir}/..` })
    // Folders in brackets, such as "(buyer)", are not part of the address.
    .map((file) => file.replace(/^src\/app|\/\([^)]+\)|\/page\.tsx$/g, ""))
    .filter((route) => route !== ""); // The first page only sends people on. See below.
  expect(pages.sort()).toEqual(Object.keys(routes).sort());
});

test("the first page opens the sales", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/sales$/);
});

test.describe("an address that does not exist", () => {
  test.use({ expectedProblem: /404/ });
  for (const [address, title] of [
    ["/nothing", "We cannot find this page"],
    // This page went away with V2.
    ["/orders/0147/pay", "We cannot find this page"],
    ["/sales/SO-9999", "We cannot find this sale"],
    ["/orders/9999", "We cannot find this order"],
  ]) {
    test(`${address} is explained`, async ({ page }) => {
      await page.goto(address);
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
      await page.getByRole("link", { name: "See all open sales" }).click();
      await expect(page).toHaveURL(/\/sales$/);
    });
  }
});
