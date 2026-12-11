import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
      "@tests": path.resolve(process.cwd(), "test"),
      "server-only": path.resolve(process.cwd(), "node_modules/server-only/empty.js"),
    },
  },
  test: {
    include: ["test/stack/response-time.test.ts", "test/stack/response-time-export.test.ts"],
    fileParallelism: false,
    testTimeout: 300_000,
  },
});
