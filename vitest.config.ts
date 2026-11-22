import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
      "@tests": path.resolve(process.cwd(), "test"),
      "server-only": path.resolve(process.cwd(), "node_modules/server-only/empty.js"),
    },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}", "test/{unit,integration}/**/*.test.ts"],
    setupFiles: ["test/setup.ts"],
    restoreMocks: true,
    clearMocks: true,
    testTimeout: 5_000,
  },
});
