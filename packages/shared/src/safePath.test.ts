import { expect, it } from "vitest";
import { safePath } from "./safePath";

const allowed = ["/sales", "/orders"] as const;

it("keeps the app's own paths", () => {
  for (const path of ["/sales", "/sales/SO-0031", "/orders/0147/pickup"]) expect(safePath(path, allowed)).toBe(path);
});

it("keeps what comes after the path", () => {
  for (const path of [
    "/sales?tab=buyer",
    "/orders/0147?tab=a&from=/sales#part-2",
    "/sales#top",
    // Only text for the page itself. It still opens our own page.
    "/sales?next=//evil.com",
    "/sales?q=ត្រកួន&x=%2F%2Fevil.com",
  ]) {
    expect(safePath(path, allowed)).toBe(path);
    expect(new URL(path, "https://our.app").origin).toBe("https://our.app");
  }
});

it.each([
  "//evil.com",
  "//evil.com?/sales",
  "//evil.com/sales",
  "/\\evil.com",
  "\\\\evil.com",
  "/sales\\..\\..\\evil.com",
  "https://evil.com",
  "https:evil.com",
  "javascript:alert(1)",
  "javascript:alert(1)//sales",
  "/sales:javascript",
  "?next=/sales",
  "#/sales",
  "/?/sales",
  // Browsers drop tabs and new lines, so these are "//evil.com".
  "/\t/evil.com",
  "/\n/evil.com",
  " //evil.com",
  "/sales\n",
  // Written in another way.
  "/%2Fevil.com",
  "%2F%2Fevil.com",
  "/sales/%2e%2e/items",
  "/sales/..%2f..%2fitems",
  "/sales%2f..%2fitems",
  "/sales/%5cevil.com",
  "/sales/%00",
  "/sales%3Fnext=1",
])("refuses %j", (path) => {
  expect(safePath(path, allowed)).toBe("/sales");
});

it("sends every other path to the first allowed one", () => {
  const bad = [null, "", "/", "/items", "/salesmen", "//evil.com", "/sales//evil.com", "/sales/../items", "/items?from=/sales", "/sales/../items?x", "https://evil.com/sales", "/sales/"];
  for (const path of bad) expect(safePath(path, allowed)).toBe("/sales");
});
