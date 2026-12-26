import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // The dev-mode e2e check's build folder.
    ".next-e2e-dev/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The City is its own app with its own lint run (city/).
    "city/**",
  ]),
]);

export default eslintConfig;
