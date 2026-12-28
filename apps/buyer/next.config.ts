import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The browser tests build into their own folder, so they never break a running `pnpm start`.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  transpilePackages: ["@agri/access", "@agri/api", "@agri/shared", "@agri/ui"],
  cacheComponents: true,
  partialPrefetching: true,
  // All data lives in the browser, so AppGate renders no page on the server.
  // Without this, next dev reports every page as "dropped from rendering".
  experimental: { instantInsights: { validationLevel: "manual-warning" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
