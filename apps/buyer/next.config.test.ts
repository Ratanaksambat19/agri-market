import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";

const API_ORIGIN = "https://api.example.com";

/** The config as `next build` or `next dev` reads it. */
async function read(env: Record<string, string>) {
  vi.resetModules();
  vi.unstubAllEnvs();
  for (const [name, value] of Object.entries({ MOCK_CONTROLS: "", NEXT_PUBLIC_DEMO: "", API_ORIGIN, ...env })) vi.stubEnv(name, value);
  const { default: config } = await import("./next.config");
  return config;
}

it.each([
  ["a production build", { NODE_ENV: "production" }, ["tsx", "ts"], false],
  ["a demo build", { NODE_ENV: "production", NEXT_PUBLIC_DEMO: "true" }, ["tsx", "ts", "demo.tsx"], true],
  ["the build for the browser tests", { NODE_ENV: "production", NEXT_PUBLIC_DEMO: "true", MOCK_CONTROLS: "true" }, ["tsx", "ts", "dev.tsx", "demo.tsx"], true],
  ["development", { NODE_ENV: "development", NEXT_PUBLIC_DEMO: "true" }, ["tsx", "ts", "dev.tsx", "demo.tsx"], true],
])("%s has only its own pages and addresses", async (_name, env, pages, mock) => {
  const config = await read(env);
  const rewrites = (await config.rewrites?.()) as { source: string }[];
  expect(config.pageExtensions).toEqual(pages);
  expect(rewrites.map(({ source }) => source)).toEqual(["/api/v1/:path*", ...(mock ? ["/__mock/:path*"] : [])]);
});

it("ignores a slash at the end of the address of the API", async () => {
  const config = await read({ NODE_ENV: "production", API_ORIGIN: `${API_ORIGIN}/` });
  const [api] = (await config.rewrites?.()) as { destination: string }[];
  expect(api.destination).toBe(`${API_ORIGIN}/api/v1/:path*`);
});

it("says what to set when the address of the API is missing", async () => {
  const config = await read({ NODE_ENV: "production", API_ORIGIN: "" });
  await expect(config.rewrites?.()).rejects.toThrow("API_ORIGIN is not set");
});

const dist = mkdtempSync(join(tmpdir(), "buyer-build-"));
afterEach(() => rmSync(dist, { recursive: true, force: true }));

const ALL = '"mock:dara" "/demo/channel" t("demo.title")';
it.each([
  ["", '"mock:dara"', "without NEXT_PUBLIC_DEMO=true, but static/app.js has the sample buyer"],
  ["yes", '"/demo/channel"', "without NEXT_PUBLIC_DEMO=true, but static/app.js has the /demo pages"],
  ["", 't("demo.title")', "has code that shows a text of the demo"],
  ["true", '"mock:dara"', "the /demo pages cannot be found"],
  ["", '{demo:{title:"Demo controls"}}', null],
  ["true", ALL, null],
])("checks the build: NEXT_PUBLIC_DEMO=%s with the code '%s'", async (NEXT_PUBLIC_DEMO, code, problem) => {
  mkdirSync(join(dist, "static"), { recursive: true });
  writeFileSync(join(dist, "static/app.js"), code);
  const { compiler } = await read({ NODE_ENV: "production", NEXT_PUBLIC_DEMO });
  const check = compiler!.runAfterProductionCompile!({ projectDir: ".", distDir: dist });
  if (problem) await expect(check).rejects.toThrow(problem);
  else await expect(check).resolves.toBeUndefined();
});
