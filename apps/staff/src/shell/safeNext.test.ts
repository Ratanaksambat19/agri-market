import { expect, it } from "vitest";
import { safeNext } from "./safeNext";

it("goes back to a page of this app", () => {
  for (const path of ["/items", "/sales/SO-0031/orders", "/handover/sen_sok/0147"]) expect(safeNext(path)).toBe(path);
});

it("goes to the first tab for anything else", () => {
  for (const path of [null, "", "/", "/sign-in", "/dev/ui", "//evil.example", "https://evil.example", "/\\evil", "/sales/../sign-in"]) {
    expect(safeNext(path)).toBe("/");
  }
});
