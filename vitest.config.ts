import { defineConfig } from "vitest/config";

// One Vitest run covers every workspace package (unit tests live next to the code as *.test.ts).
export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: ["packages/engine/src/**/*.ts"],
      exclude: ["**/*.test.ts", "**/__tests__/**"],
      reporter: ["text-summary", "text"],
      // PLAN.md Phase 2 acceptance: ≥ 90 % line coverage on the engine core.
      thresholds: { lines: 90, statements: 90, functions: 90, branches: 85 },
    },
    projects: [
      {
        test: {
          name: "packages",
          include: ["packages/*/src/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        test: {
          name: "web",
          include: ["apps/web/src/**/*.test.{ts,tsx}"],
          environment: "node",
        },
      },
    ],
  },
});
