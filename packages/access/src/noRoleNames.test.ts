import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Rule P6: permissions decide, never the name of a role. The names are from SRS 4.3.
const ROLE = /distributor|drop-?_?off[-_ ]?staff|viewer|admin|\brole\s*[.?[]|\.\s*role\b|["']role["']/i;

const files = readdirSync(import.meta.dirname).filter((name) => !name.includes(".test."));

it("finds a role name", () => {
  for (const code of ['me.role.key === "x"', "me?.role", "role?.key", 'id === "dropoff_staff"', '"distributor"']) {
    expect(code).toMatch(ROLE);
  }
});

it("the source never looks at a role", () => {
  expect(files).toEqual(expect.arrayContaining(["createAccess.tsx", "isAllowed.ts"]));
  for (const name of files) expect(readFileSync(`${import.meta.dirname}/${name}`, "utf8"), name).not.toMatch(ROLE);
});
