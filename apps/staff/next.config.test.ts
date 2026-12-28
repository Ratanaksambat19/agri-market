import { expect, it, vi } from "vitest";

/** The config as `next build` or `next dev` reads it. */
async function read(env: Record<string, string>) {
  vi.resetModules();
  vi.unstubAllEnvs();
  for (const [name, value] of Object.entries({ MOCK_CONTROLS: "", ...env })) vi.stubEnv(name, value);
  const { default: config } = await import("./next.config");
  const rewrites = (await config.rewrites?.()) as { source: string }[];
  return { pages: config.pageExtensions, sources: rewrites.map(({ source }) => source) };
}

it("leaves the /dev pages and the mock's controls out of a production build", async () => {
  expect(await read({ NODE_ENV: "production" })).toEqual({ pages: ["tsx", "ts"], sources: ["/api/v1/:path*"] });
});

it("has them in development, and in the build for the browser tests", async () => {
  for (const [NODE_ENV, MOCK_CONTROLS] of [["development", ""], ["production", "true"]]) {
    const { pages, sources } = await read({ NODE_ENV, MOCK_CONTROLS });
    expect(pages).toContain("dev.tsx");
    expect(sources).toContain("/__mock/:path*");
  }
});
