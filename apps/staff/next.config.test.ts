import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";

const API_ORIGIN = "https://api.example.com";

/** The config as `next build` or `next dev` reads it. */
async function read(env: Record<string, string>) {
  vi.resetModules();
  vi.unstubAllEnvs();
  for (const [name, value] of Object.entries({ MOCK_CONTROLS: "", NEXT_PUBLIC_AUTH: "", API_ORIGIN, ...env })) vi.stubEnv(name, value);
  const { default: config } = await import("./next.config");
  return config;
}

async function parts(env: Record<string, string>) {
  const config = await read(env);
  const rewrites = (await config.rewrites?.()) as { source: string }[];
  return { pages: config.pageExtensions, sources: rewrites.map(({ source }) => source) };
}

it("leaves the /dev pages and the mock's controls out of a production build", async () => {
  expect(await parts({ NODE_ENV: "production" })).toEqual({ pages: ["tsx", "ts"], sources: ["/api/v1/:path*"] });
});

it("has them in development, and in the build for the browser tests", async () => {
  for (const [NODE_ENV, MOCK_CONTROLS] of [["development", ""], ["production", "true"]]) {
    const { pages, sources } = await parts({ NODE_ENV, MOCK_CONTROLS });
    expect(pages).toContain("dev.tsx");
    expect(sources).toContain("/__mock/:path*");
  }
});

it("says what to set when the address of the API is missing", async () => {
  const config = await read({ NODE_ENV: "production", API_ORIGIN: "" });
  await expect(config.rewrites?.()).rejects.toThrow("API_ORIGIN is not set");
});

const dist = mkdtempSync(join(tmpdir(), "staff-build-"));
afterEach(() => rmSync(dist, { recursive: true, force: true }));

it.each([
  ["", "distributor-sen-sok agri-staff-person", "without NEXT_PUBLIC_AUTH=mock, but static/app.js has the tokens of the test people"],
  ["keycloak", "agri-staff-person", "without NEXT_PUBLIC_AUTH=mock, but static/app.js has the mock's way to sign in"],
  ["mock", "", "the tokens of the test people cannot be found"],
  ["", "", null],
  ["mock", "distributor-sen-sok agri-staff-person", null],
])("checks the build: NEXT_PUBLIC_AUTH=%s with the code '%s'", async (NEXT_PUBLIC_AUTH, code, problem) => {
  mkdirSync(join(dist, "static"), { recursive: true });
  writeFileSync(join(dist, "static/app.js"), code);
  const { compiler } = await read({ NODE_ENV: "production", NEXT_PUBLIC_AUTH });
  const check = compiler!.runAfterProductionCompile!({ projectDir: ".", distDir: dist });
  if (problem) await expect(check).rejects.toThrow(problem);
  else await expect(check).resolves.toBeUndefined();
});
