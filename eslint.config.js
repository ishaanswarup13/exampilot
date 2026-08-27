import js from "@eslint/js";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist",
      ".output",
      ".vinxi",
      // apps/* are independent projects with their own eslint config, lint
      // script and dependency tree (see apps/mobile/eslint.config.js) — the
      // web app's config must not reach across that boundary.
      "apps",
      // Generated verbatim by external tooling ("do not edit directly") and
      // re-emitted in that tool's own formatting, not this repo's Prettier
      // style. Linting/reformatting them only churns a diff the next
      // regeneration immediately reverts.
      "src/integrations/supabase/types.ts", // `supabase gen types typescript`
      "src/integrations/supabase/previewAuthStorage.ts", // Lovable codegen
      "src/routeTree.gen.ts", // TanStack Router generator
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "server-only",
              message:
                "TanStack Start does not use the Next.js `server-only` package. Rename the module to `*.server.ts` or mark it with `@tanstack/react-start/server-only`.",
            },
          ],
        },
      ],
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  eslintPluginPrettier,
);
