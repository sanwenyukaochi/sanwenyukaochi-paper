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
    files: ["src/lib/**/*.ts"],
    ignores: ["src/lib/content.ts", "src/lib/feeds.ts", "src/lib/site-mode.ts"],
    rules: {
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
            "**/components/**",
            "**/layouts/**",
            "**/pages/**",
          ],
        },
      ],
    },
  },
  { files: ["**/*.mjs"], languageOptions: { globals: globals.node } },
  {
    files: ["src/components/**/*.ts", "tests/**/*.spec.ts", "scripts/visual.mjs"],
    languageOptions: { globals: globals.browser },
  },
];
