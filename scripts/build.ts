import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Used by next.config.ts of both apps.

/** Where /api/v1 is sent. It has no default, because an app built for the wrong address looks fine until it is used. */
export function apiOrigin(): string {
  // `next typegen` reads the config as if it were a build, but it needs no API.
  if (process.argv.includes("typegen")) return "http://localhost";
  // A slash at the end would send every call to //api/v1, which no server knows.
  const origin = process.env.API_ORIGIN?.replace(/\/+$/, "");
  if (origin) return origin;
  throw new Error(
    "API_ORIGIN is not set. A production build needs the address of the API, without /api/v1, " +
      "such as API_ORIGIN=https://api.example.com. To try a build with the mock API, use API_ORIGIN=http://localhost:4000. " +
      'See "Settings for a build" in README.md.',
  );
}

/**
 * Runs in every production build. Without the setting, the build fails when a part that belongs to it is still inside.
 * With the setting, it fails when a part is not found, because then this check no longer knows what to look for.
 */
export async function checkBuild(distDir: string, { setting, on }: { setting: string; on: boolean }, parts: Record<string, RegExp>) {
  const files = globSync(["static/**/*.js", "server/**/*.js"], { cwd: distDir }).map((name) => ({
    name,
    text: readFileSync(join(distDir, name), "utf8"),
  }));
  for (const [part, pattern] of Object.entries(parts)) {
    const file = files.find(({ text }) => pattern.test(text));
    if (file && !on) throw new Error(`This build is made without ${setting}, but ${file.name} has ${part}.`);
    if (!file && on) throw new Error(`This build is made with ${setting}, but ${part} cannot be found. Correct the pattern in next.config.ts.`);
  }
}
