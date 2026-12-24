import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "coverage/**",
      "frontend/coverage/**",
      "test-results/**",
      "course/**",
      "community_contributions/**",
      "docs/**",
      ".venv/**",
      ".playwright-mcp/**",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: { complexity: ["error", 15] },
  },
  {
    files: ["frontend/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
  },
  {
    files: [
      "e2e/**/*.ts",
      "playwright.config.ts",
      "frontend/vite.config.ts",
      "scripts/**/*.mjs",
      ".claude/hooks/*.mjs",
      "eslint.config.js",
    ],
    languageOptions: { globals: globals.node },
  },
  prettier,
);
