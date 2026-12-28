import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

// Rules P6 and C2, which TypeScript and the linter cannot check.

const folder = fileURLToPath(new URL("..", import.meta.url));
const files = readdirSync(folder, { recursive: true, encoding: "utf8" })
  .filter((name) => /\.tsx?$/.test(name) && !name.includes(".test."))
  .map((name) => ({ name, code: readFileSync(`${folder}/${name}`, "utf8") }));

it("no file decides by the key of a role", () => {
  expect(files.length).toBeGreaterThan(50);
  expect(files.filter(({ code }) => /role\??\.key|\brole\b\s*[=!]==?/.test(code)).map(({ name }) => name)).toEqual([]);
});

it("screens only reach the API through the hooks in queries", () => {
  const screens = files.filter(({ name }) => name.startsWith("features"));
  expect(screens.length).toBeGreaterThan(20);
  expect(screens.filter(({ code }) => /useApi|createClient|staffApi/.test(code)).map(({ name }) => name)).toEqual([]);
});
