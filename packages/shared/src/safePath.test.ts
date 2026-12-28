import { expect, it } from "vitest";
import { safePath } from "./safePath";

const allowed = ["/sales", "/orders"] as const;

it("keeps the app's own paths", () => {
  for (const path of ["/sales", "/sales/SO-0031", "/orders/0147/pickup"]) expect(safePath(path, allowed)).toBe(path);
});

it("sends every other path to the first allowed one", () => {
  const bad = [null, "", "/", "/items", "/salesmen", "//evil.com", "/sales//evil.com", "/sales/../items", "/sales?next=/x", "https://evil.com/sales", "/sales/"];
  for (const path of bad) expect(safePath(path, allowed)).toBe("/sales");
});
