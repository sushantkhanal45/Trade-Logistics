import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": here("./src"),
      // "server-only" throws outside a React Server Component bundle; in tests it is a no-op.
      "server-only": here("./tests/unit/stubs/server-only.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    // The first run downloads a MongoDB binary for the database tests.
    hookTimeout: 180_000,
    testTimeout: 30_000,
  },
});
