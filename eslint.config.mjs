import { builtinModules } from "node:module";
import js from "@eslint/js";
import globals from "globals";
import ts from "typescript-eslint";
import astro from "eslint-plugin-astro";
export default [
  { ignores: ["dist/**", ".astro/**", ".reference/**", "test-results/**", "tests/baselines/**"] },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...astro.configs.recommended,
  {
    files: ["src/lib/**/*.ts", "src/config/**/*.ts"],
    rules: {
      "no-restricted-globals": ["error", { globals: ["process"], checkGlobalObject: true }],
      "no-restricted-syntax": [
        "error",
        { selector: "ImportExpression", message: "Use static imports in domain modules." },
        {
          selector: "TSImportType",
          message: "Use a static import type so dependency checks apply.",
        },
        {
          selector: "MetaProperty[meta.name='import']",
          message: "Pass environment values into domain functions.",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: builtinModules.filter((name) => !name.startsWith("node:")),
          patterns: [
            "node:*",
            "astro",
            "astro:*",
            "astro/**",
            "@astrojs/**",
            "**/scripts/**",
            "**/adapters/**",
            "**/components/**",
            "**/layouts/**",
            "**/pages/**",
            "**/styles/**",
            "**/content.config.ts",
            "**/content.config",
          ],
        },
      ],
    },
  },
  { files: ["**/*.mjs"], languageOptions: { globals: globals.node } },
  {
    files: ["src/components/**/*.ts", "tests/**/*.spec.ts", "tests/visual/visual.mjs"],
    languageOptions: { globals: globals.browser },
  },
];
