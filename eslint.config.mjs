import { readdirSync } from "node:fs";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// One config for the whole repository. A new app or package is covered as soon as its folder exists.
const root = import.meta.dirname;
const apps = readdirSync(`${root}/apps`, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const HEX = "/#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\\b/i";
const HEX_MESSAGE = "Use a colour token, such as bg-primary. Tokens are in the base styles.";

const CLOCK_MESSAGE = "Use now() from @agri/shared. It follows the server's clock.";
// "new Date()" and "Date()" read the phone's clock too. A later block with this rule replaces it, so repeat CLOCK there.
const CLOCK = { selector: ':matches(NewExpression, CallExpression)[callee.name="Date"][arguments.length=0]', message: CLOCK_MESSAGE };

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(["**/.next/**", "**/out/**", "**/build/**", "**/next-env.d.ts", "**/test-results/**", "**/playwright-report/**"]),
  {
    // React and Next.js are not installed at the root, so the plugins cannot find them alone.
    settings: { react: { version: "19.3" }, next: { rootDir: "apps/*/" } },
  },
  {
    rules: {
      "import/no-restricted-paths": [
        "error",
        {
          basePath: root,
          zones: [
            { target: "packages", from: "apps", message: "Packages must not import from apps." },
            ...apps.map((app) => ({
              target: `apps/${app}`,
              from: apps.filter((other) => other !== app).map((other) => `apps/${other}`),
              message: "Apps must not import from each other. Put shared code in a package.",
            })),
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        {
          globals: [{ name: "fetch", message: "Only @agri/api calls fetch. Use the hooks in src/queries." }],
          checkGlobalObject: true,
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@tanstack/react-query",
              importNames: ["useMutation"],
              message: "Use useActionMutation, which checks the permission first.",
            },
          ],
        },
      ],
      "no-restricted-properties": [
        "error",
        { object: "Date", property: "now", message: CLOCK_MESSAGE },
      ],
      "no-restricted-syntax": ["error", CLOCK],
    },
  },
  {
    files: ["apps/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        CLOCK,
        // themeColor goes into a <meta> tag, where CSS tokens do not work.
        { selector: `:not(Property[key.name="themeColor"]) > Literal[value=${HEX}]`, message: HEX_MESSAGE },
        { selector: `TemplateElement[value.raw=${HEX}]`, message: HEX_MESSAGE },
      ],
    },
  },

  // The one place where each of these is allowed.
  { files: ["packages/api/**"], rules: { "no-restricted-globals": "off" } },
  { files: ["packages/access/**"], rules: { "no-restricted-imports": "off" } },
  { files: ["packages/shared/**"], rules: { "no-restricted-properties": "off", "no-restricted-syntax": "off" } },
  // The mock is the server, so this is the clock that now() follows.
  { files: ["apps/mock-api/src/clock.ts"], rules: { "no-restricted-properties": "off", "no-restricted-syntax": "off" } },

  // Code from before these rules. The named task moves or replaces the file, and removes its line here.
  // FND-9: the hooks move to src/queries, and the payment screen goes away.
  {
    files: ["apps/buyer/src/lib/api/hooks.ts", "apps/buyer/src/features/demo/hooks.ts"],
    rules: { "no-restricted-imports": "off" },
  },
  { files: ["apps/buyer/src/features/payment/PayScreen.tsx"], rules: { "no-restricted-syntax": ["error", CLOCK] } },
  // FND-9: the browser tests are split. This one times a real wait.
  { files: ["apps/buyer/e2e/details.spec.ts"], rules: { "no-restricted-properties": "off" } },
]);

export default eslintConfig;
