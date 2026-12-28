import { ESLint } from "eslint";
import { expect, it } from "vitest";

// The linter keeps every app on the server's clock. This checks the rules in eslint.config.mjs at the root.

const root = `${import.meta.dirname}/../../..`;
const eslint = new ESLint({ cwd: root });

/** The rules that this code breaks, as if it was in this file. */
async function broken(filePath: string, code: string) {
  const [{ messages }] = await eslint.lintText(`export const time = ${code};\n`, { filePath: `${root}/${filePath}` });
  return messages.map(({ ruleId }) => ruleId);
}

const PHONE_CLOCK = ["Date.now()", "new Date()", "Date()"];

it("no file may read the phone's clock", { timeout: 60_000 }, async () => {
  for (const file of [
    "apps/buyer/src/app/Example.tsx",
    "apps/buyer/src/lib/example.ts",
    "apps/mock-api/src/routes/example.ts",
    "packages/ui/src/Example.tsx",
    "packages/api/src/example.ts",
    "packages/access/src/example.ts",
  ]) {
    for (const code of PHONE_CLOCK) expect(await broken(file, code), `${code} in ${file}`).toHaveLength(1);
    expect(await broken(file, "new Date(0)"), file).toEqual([]);
  }
});

it("only the two clocks may read it", { timeout: 60_000 }, async () => {
  for (const file of ["packages/shared/src/example.ts", "apps/mock-api/src/clock.ts"]) {
    for (const code of PHONE_CLOCK) expect(await broken(file, code), `${code} in ${file}`).toEqual([]);
  }
});

it("the rule for colours still works next to it", { timeout: 60_000 }, async () => {
  expect(await broken("apps/buyer/src/app/Example.tsx", '"#1b6b3a"')).toEqual(["no-restricted-syntax"]);
});
