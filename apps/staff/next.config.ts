import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";
import { apiOrigin, checkBuild } from "../../scripts/build";

// The mock's test controls and the /dev pages. A production build leaves them out,
// unless it is made for the browser tests.
const hasTestTools = process.env.NODE_ENV !== "production" || process.env.MOCK_CONTROLS === "true";
// The list of test people on the sign-in page.
const hasTestPeople = process.env.NEXT_PUBLIC_AUTH === "mock";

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
  // Without a value here, the code behind a missing setting would stay in the build, only switched off.
  env: { NEXT_PUBLIC_AUTH: process.env.NEXT_PUBLIC_AUTH ?? "" },
  compiler: {
    runAfterProductionCompile: ({ distDir }) =>
      checkBuild(distDir, { setting: "NEXT_PUBLIC_AUTH=mock", on: hasTestPeople }, {
        // Not "distributor" and "viewer", which are ordinary words. They are in the same list as these.
        "the tokens of the test people": /distributor-sen-sok|dropoff-sen-sok|dropoff-both/,
      }),
  },
  // The browser only talks to this app, so there is no CORS, and cookies pass through.
  rewrites: async () => {
    const api = apiOrigin();
    return [
      { source: "/api/v1/:path*", destination: `${api}/api/v1/:path*` },
      ...(hasTestTools
        ? [
            { source: "/__mock/:path*", destination: `${api}/__mock/:path*` },
            // The photos in the component gallery.
            { source: "/products/:path*", destination: `${api}/api/v1/mock-files/products/:path*` },
          ]
        : []),
    ];
  },
  // The badge of Next.js covers the first tab on a phone. Errors still show.
  devIndicators: false,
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
