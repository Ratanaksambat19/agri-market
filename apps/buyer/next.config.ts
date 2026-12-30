import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";
import { apiOrigin, checkBuild } from "../../scripts/build";

// The /dev pages. A production build leaves them out, unless it is made for the browser tests.
const hasTestTools = process.env.NODE_ENV !== "production" || process.env.MOCK_CONTROLS === "true";
// The demo panel, the /demo pages and the sample buyer.
const isDemo = process.env.NEXT_PUBLIC_DEMO === "true";

// `next dev` only trusts localhost. Without this, a phone that opens the network address stays on "Loading".
const ownAddresses = Object.values(networkInterfaces())
  .flat()
  .flatMap((address) => (address?.family === "IPv4" && !address.internal ? [address.address] : []));

const nextConfig: NextConfig = {
  // The browser tests build into their own folder, so they never break a running `pnpm start`.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  transpilePackages: ["@agri/access", "@agri/api", "@agri/shared", "@agri/ui"],
  allowedDevOrigins: ownAddresses,
  // A page in a file named page.dev.tsx only exists where the test tools do, and page.demo.tsx only with the demo.
  pageExtensions: ["tsx", "ts", ...(hasTestTools ? ["dev.tsx"] : []), ...(isDemo ? ["demo.tsx"] : [])],
  // Without a value here, the code behind a missing setting would stay in the build, only switched off.
  env: { NEXT_PUBLIC_DEMO: String(isDemo) },
  compiler: {
    runAfterProductionCompile: ({ distDir }) =>
      checkBuild(distDir, { setting: "NEXT_PUBLIC_DEMO=true", on: isDemo }, {
        "the sample buyer": /mock:dara/,
        "the /demo pages": /["'`]\/demo\//,
        // Such as t("demo.title"). The texts themselves are in every build.
        "code that shows a text of the demo": /["'`]demo\.\w/,
      }),
  },
  // The browser only talks to this app, so there is no CORS, and cookies pass through.
  rewrites: async () => {
    const api = apiOrigin();
    return [
      { source: "/api/v1/:path*", destination: `${api}/api/v1/:path*` },
      // The mock's controls, for the tests and the demo panel.
      ...(hasTestTools || isDemo ? [{ source: "/__mock/:path*", destination: `${api}/__mock/:path*` }] : []),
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
