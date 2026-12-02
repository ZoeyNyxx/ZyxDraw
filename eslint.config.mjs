import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["node_modules", "dist", "site/dist"]),
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["eslint.config.mjs", "site/build.mjs"],
        },
      },
    },
  },
  {
    // Test stand-ins for file readers are async to match ReadFile, without awaiting anything.
    files: ["tests/**/*.ts"],
    rules: { "@typescript-eslint/require-await": "off" },
  },
  {
    // The language must run in every host: no Node, no file system, no DOM.
    // Only the command (cli.ts, bin.ts) may use Node.
    files: ["src/**/*.ts"],
    ignores: ["src/cli.ts", "src/bin.ts", "src/editor/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["fs", "path", "node:*", "**/cli.js", "**/bin.js"],
              message: "The language must stay pure: no Node, no file system, no DOM. Only cli.ts and bin.ts may use Node.",
            },
          ],
        },
      ],
      "no-restricted-globals": ["error", "document", "window", "navigator", "localStorage", "process"],
    },
  },
  {
    // The editor (`/editor`) runs in browsers: the DOM is fine, Node is not.
    files: ["src/editor/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["fs", "path", "node:*", "**/cli.js", "**/bin.js"],
              message: "The editor runs in browsers: no Node, no file system.",
            },
          ],
        },
      ],
      "no-restricted-globals": ["error", "process"],
    },
  },
]);
