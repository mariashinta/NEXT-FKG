import path from "node:path";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
      "@tests": path.resolve(process.cwd(), "test"),
      "server-only": path.resolve(process.cwd(), "node_modules/server-only/empty.js"),
    },
  },
  test: {
    include: ["test/stack/**/*.test.ts"],
    exclude: [
      ...configDefaults.exclude,
      "test/stack/response-time.test.ts",
      "test/stack/response-time-export.test.ts",
      "test/stack/response-time-load.test.ts",
    ],
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
