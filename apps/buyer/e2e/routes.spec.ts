import { globSync } from "node:fs";
import { button, expect, test } from "./fixtures";

// Every route of the app, with something only that screen shows. The title is enough where that is not decided yet.
// A new route needs a line here. The next test reports one without.
const routes: Record<string, { open: string; title: string | RegExp; shows?: string | RegExp }> = {
  "/welcome": { open: "/welcome", title: "Community goods", shows: "Continue with Telegram" },
  "/sales": { open: "/sales", title: "Open sales", shows: "Mixed vegetables" },
  "/sales/[number]": { open: "/sales/SO-0031", title: "Mixed vegetables", shows: "Morning glory" },
  "/basket": { open: "/basket", title: "Your basket", shows: "Your basket is empty" },
  "/orders": { open: "/orders", title: "Order history", shows: /0147/ },
  "/orders/[number]": { open: "/orders/0147", title: "Order details", shows: /0147/ },
  "/orders/[number]/pickup": { open: "/orders/0147/pickup", title: "Pickup code", shows: "0147" },
  "/profile": { open: "/profile", title: "Profile", shows: "Dara" },
  "/demo/channel": { open: "/demo/channel", title: "Community goods", shows: "See all open sales" },
  "/demo/bot": { open: "/demo/bot", title: "Community goods bot" },
};

test.use({ scenario: "day2" });

for (const [route, { open, title, shows }] of Object.entries(routes)) {
  // SO-0031 is still open on the first day.
  test.describe(route, () => {
    if (route.startsWith("/sales")) test.use({ scenario: "day1" });
    test("opens", async ({ page }) => {
      await page.goto(open);
      await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
      if (shows) await expect(page.getByText(shows, { exact: typeof shows === "string" }).filter({ visible: true }).first()).toBeVisible();
      await expect(page).toHaveURL(open);
    });
  });
}

// A screen with data shows a skeleton first, and can try again after an error.
for (const [address, request] of [
  ["/sales", "/buyer/sales"],
  ["/sales/SO-0031", "/buyer/sales/SO-0031"],
  ["/orders", "/buyer/orders"],
  ["/orders/0147", "/buyer/orders/0147"],
  ["/orders/0147/pickup", "/buyer/orders/0147/pickup-code"],
]) {
  test.describe(address, () => {
    test.use({ expectedProblem: /403/ });
    test("shows that it is loading, and an error", async ({ page }) => {
      let answer = () => {};
      const asked = new Promise<void>((resolve) => { answer = resolve; });
      // The lists load early, and then a screen has its data at once. So they fail here too.
      await page.route(/\/api\/v1\/buyer\/(sales|orders)$/, (route) => route.fulfill({ status: 403, json: { code: "FORBIDDEN" } }));
      await page.route(`**/api/v1${request}`, async (route) => {
        await asked;
        await route.fulfill({ status: 403, json: { code: "FORBIDDEN" } });
      });
      await page.goto(address);
      await expect(page.getByText("Loading")).toBeAttached();
      answer();
      await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
      await page.unrouteAll();
      await button(page, "Try again").click();
      await expect(page.getByRole("heading", { name: "Something went wrong" })).toHaveCount(0);
      await expect(page.getByText("Loading")).toHaveCount(0);
    });
  });
}

test("every page of the app is in the list", () => {
  // A page.dev.tsx only tests a hook or a component, so it needs no line.
  const pages = globSync("src/app/**/page{,.demo}.tsx", { cwd: `${test.info().project.testDir}/..` })
    // Folders in brackets, such as "(buyer)", are not part of the address.
    .map((file) => file.replace(/^src\/app|\/\([^)]+\)|\/page(\.demo)?\.tsx$/g, ""))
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
