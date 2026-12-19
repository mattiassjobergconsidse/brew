import { defineConfig } from "vitest/config";

// One Vitest run covers every workspace package (unit tests live next to the code as *.test.ts).
export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: [
        "packages/engine/src/**/*.ts",
        "packages/content/src/**/*.ts",
        "packages/bots/src/**/*.ts",
        "packages/bots/cli/args.ts",
        "packages/protocol/src/**/*.ts",
        "packages/net/src/**/*.ts",
      ],
      exclude: ["**/*.test.ts", "**/__tests__/**"],
      reporter: ["text-summary", "text"],
      thresholds: {
        // PLAN.md Phase 2 acceptance: ≥ 90 % line coverage on the engine core.
        lines: 90,
        statements: 90,
        functions: 90,
        branches: 85,
        // PLAN.md Phase 5 acceptance: no untested content. Every content function runs in a test.
        "packages/content/src/**/*.ts": { functions: 100, lines: 95, statements: 95, branches: 85 },
      },
    },
    projects: [
      {
        test: {
          name: "packages",
          include: ["packages/*/src/**/*.test.ts", "packages/*/cli/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        test: {
          name: "web",
          include: ["apps/web/src/**/*.test.{ts,tsx}"],
          environment: "node",
          // Let tests read CSS as text (`tokens.css?raw` in the contrast test).
          css: { include: [/tokens\.css/] },
        },
      },
    ],
  },
});
