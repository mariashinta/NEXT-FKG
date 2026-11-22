import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
      "@tests": path.resolve(process.cwd(), "test"),
    },
  },
  test: {
    include: ["test/stack/**/*.test.ts"],
    testTimeout: 15_000,
  },
});
