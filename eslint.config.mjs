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
    files: ["src/lib/{paths,publication,schema,listings,environment}.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["node:*", "astro:*", "**/scripts/*", "**/components/*", "**/pages/*"] },
      ],
    },
  },
  { files: ["**/*.mjs"], languageOptions: { globals: globals.node } },
  {
    files: ["src/**/*.js", "tests/**/*.ts", "scripts/visual.mjs"],
    languageOptions: { globals: globals.browser },
  },
];
