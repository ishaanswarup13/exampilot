import { defineConfig } from "vitest/config";

// Deliberately independent of vite.config.ts (which pulls in the full
// TanStack Start / Nitro / Tailwind plugin stack via @lovable.dev/vite-tanstack-config).
// The planner is pure TypeScript with no React/DOM/Supabase dependency, so its
// tests run fastest — and prove that portability — against a plain Node env.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
