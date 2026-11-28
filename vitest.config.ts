import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true }, // honours the "@/..." alias from tsconfig
  test: {
    // Node by default: the guide engine is pure functions. Files that need a
    // browser-like window (hooks, components) opt in with `// @vitest-environment jsdom`.
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx", "src/**/*.test.ts"],
    setupFiles: ["tests/setup/indexeddb.ts"],
    coverage: { reporter: ["text", "html"], include: ["src/lib/**"] },
  },
});
