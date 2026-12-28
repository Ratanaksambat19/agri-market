import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

const API_ORIGIN = process.env.API_ORIGIN ?? "http://localhost:4000";

// The mock's test controls and the /dev pages. A production build leaves them out,
// unless it is made for the browser tests.
const hasTestTools = process.env.NODE_ENV !== "production" || process.env.MOCK_CONTROLS === "true";

// `next dev` only trusts localhost. Without this, a phone that opens the network address stays on "Loading".
const ownAddresses = Object.values(networkInterfaces())
  .flat()
  .flatMap((address) => (address?.family === "IPv4" && !address.internal ? [address.address] : []));

const nextConfig: NextConfig = {
  // The browser tests build into their own folder, so they never break a running `pnpm start`.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  transpilePackages: ["@agri/access", "@agri/api", "@agri/shared", "@agri/ui"],
  allowedDevOrigins: ownAddresses,
  // A page in a file named page.dev.tsx only exists where the test tools do.
  pageExtensions: ["tsx", "ts", ...(hasTestTools ? ["dev.tsx"] : [])],
  // The browser only talks to this app, so there is no CORS, and cookies pass through.
  rewrites: async () => [
    { source: "/api/v1/:path*", destination: `${API_ORIGIN}/api/v1/:path*` },
    ...(hasTestTools
      ? [
          { source: "/__mock/:path*", destination: `${API_ORIGIN}/__mock/:path*` },
          // The photos in the component gallery.
          { source: "/products/:path*", destination: `${API_ORIGIN}/api/v1/mock-files/products/:path*` },
        ]
      : []),
  ],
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
