import { existsSync, mkdirSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const appEnvironment = process.env.APP_ENV ?? "local";
const resetEnabled = process.env.ENABLE_RESET_API === "true";
const testResetBuild = appEnvironment === "test" && resetEnabled;
const productionResetBuild = appEnvironment === "production" && resetEnabled;
const routeDirectory = "src/app/admin/reset-state";
const routeFile = `${routeDirectory}/route.ts`;
const buildOutputDirectory = testResetBuild ? ".next-test" : ".next";

if (productionResetBuild) {
  process.stderr.write("Reset API tidak dapat diaktifkan untuk build production.\n");
  process.exit(1);
}

if (existsSync(routeFile)) {
  process.stderr.write(`Rute reset sementara sudah ada: ${routeFile}\n`);
  process.exit(1);
}

if (testResetBuild) {
  mkdirSync(routeDirectory, { recursive: true });
  writeFileSync(routeFile, 'export { POST } from "@/server/system/reset-state-handler";\n');
}

try {
  const build = spawnSync("node", ["node_modules/next/dist/bin/next", "build", "--webpack"], {
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_DIST_DIR: buildOutputDirectory,
      NEXT_TSCONFIG_PATH: testResetBuild ? "tsconfig.test-build.json" : "tsconfig.json",
    },
  });

  process.exitCode = build.status ?? 1;
} finally {
  if (testResetBuild && existsSync(routeFile)) {
    unlinkSync(routeFile);
    rmdirSync(routeDirectory);
  }
}
