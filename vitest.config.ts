import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true }, // honours the "@/..." alias from tsconfig
  test: {
    // Node by default: the guide engine is pure functions. Files that need a
    // browser-like window (hooks, components) opt in with `// @vitest-environment jsdom`.
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "src/**/*.test.ts"], // e2e specs belong to Playwright
    setupFiles: ["tests/setup/indexeddb.ts"],
    coverage: { reporter: ["text", "html"], include: ["src/lib/**"] },
  },
});
