import { button, expect, failNext, test, title } from "./fixtures";

// Signing in with a username and password, like on the real API. The list of test people is in shell.spec.ts.

test.describe(() => {
  test.use({ requestsFail: true });

  test("a wrong password says so and keeps the username, and the right one opens the page", async ({ page, baseURL }) => {
    await page.goto("/items");
    await expect(page).toHaveURL(/\/sign-in/);
    const send = button(page, /^Sign in$/);
    await expect(send).toBeDisabled();
    await page.getByLabel("Username").fill("vichea");
    await page.getByLabel("Password").fill("wrong");
    await send.click();
    await expect(page.getByText("The username or password is not right.")).toBeVisible();
    await expect(page.getByLabel("Username")).toHaveValue("vichea");
    await page.getByLabel("Password").fill("mock");
    await page.getByLabel("Password").press("Enter");
    await expect(page).toHaveURL(`${baseURL}/items`);
    await expect(title(page)).toBeVisible();
    // Still signed in after a reload.
    await page.reload();
    await expect(page).toHaveURL(`${baseURL}/items`);
    await expect(title(page)).toBeVisible();
  });

  for (const [what, status, code, words] of [
    ["too many tries", 429, "TOO_MANY_REQUESTS", "Too many tries. Wait a minute, then try again."],
    ["a broken server", 502, undefined, "You could not sign in. Check your connection and try again."],
  ] as const) {
    test(`${what} has its own message`, async ({ page }) => {
      await page.goto("/sign-in");
      await page.getByLabel("Username").fill("vichea");
      await page.getByLabel("Password").fill("mock");
      await failNext(page, status, code);
      await button(page, /^Sign in$/).click();
      await expect(page.getByText(words)).toBeVisible();
    });
  }
});

test("the password is hidden, and the phone can fill in both fields", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByLabel("Password")).toHaveAttribute("type", "password");
  await expect(page.getByLabel("Password")).toHaveAttribute("autocomplete", "current-password");
  await expect(page.getByLabel("Username")).toHaveAttribute("autocomplete", "username");
});
