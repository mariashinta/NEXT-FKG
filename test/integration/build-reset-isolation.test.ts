import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  cleanBuildStaging,
  cleanupGeneratedResetRoute,
  GENERATED_RESET_ROUTE_MARKER,
  resolveBuildPolicy,
  stageTestResetRoute,
  verifyBuildManifests,
} from "../../scripts/build-next.mjs";

const temporaryDirectories: string[] = [];

async function createTempDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "next-fkg-build-isolation-"));

  temporaryDirectories.push(directory);

  return directory;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("reset route build isolation", () => {
  it("AC-UMUM.01 registers the reset route only for test builds with ENABLE_RESET_API=true and rejects production activation", () => {
    expect(resolveBuildPolicy({ APP_ENV: "local", ENABLE_RESET_API: "false" })).toEqual({
      appEnvironment: "local",
      testResetBuild: false,
      buildOutputDirectory: ".next",
      tsConfigPath: "tsconfig.json",
    });

    expect(resolveBuildPolicy({ APP_ENV: "local", ENABLE_RESET_API: "true" })).toEqual({
      appEnvironment: "local",
      testResetBuild: false,
      buildOutputDirectory: ".next",
      tsConfigPath: "tsconfig.json",
    });

    expect(resolveBuildPolicy({ APP_ENV: "production", ENABLE_RESET_API: "false" })).toEqual({
      appEnvironment: "production",
      testResetBuild: false,
      buildOutputDirectory: ".next",
      tsConfigPath: "tsconfig.json",
    });

    expect(resolveBuildPolicy({ APP_ENV: "test", ENABLE_RESET_API: "true" })).toEqual({
      appEnvironment: "test",
      testResetBuild: true,
      buildOutputDirectory: ".next-test",
      tsConfigPath: "tsconfig.test-build.json",
    });

    expect(() => resolveBuildPolicy({ APP_ENV: "production", ENABLE_RESET_API: "true" })).toThrow(
      "Reset API tidak dapat diaktifkan untuk build production.",
    );

    const cliResult = spawnSync("node", ["scripts/build-next.mjs"], {
      env: { ...process.env, APP_ENV: "production", ENABLE_RESET_API: "true" },
      encoding: "utf8",
    });

    expect(cliResult.status).toBe(1);
    expect(cliResult.stderr).toContain("Reset API tidak dapat diaktifkan untuk build production.");
  });

  it("AC-UMUM.01 cleans stale generated reset route files and non-cache/dev output artifacts before build", async () => {
    const root = await createTempDirectory();
    const routeDirectory = join(root, "src/app/admin/reset-state");
    const routeFile = join(routeDirectory, "route.ts");
    const outputDirectory = join(root, ".next");

    await mkdir(routeDirectory, { recursive: true });
    await writeFile(
      routeFile,
      `${GENERATED_RESET_ROUTE_MARKER}\nexport { POST } from "@/server/system/reset-state-handler";\n`,
      "utf8",
    );
    await mkdir(join(outputDirectory, "server/app/admin/reset-state"), { recursive: true });
    await mkdir(join(outputDirectory, "cache/webpack"), { recursive: true });
    await mkdir(join(outputDirectory, "dev"), { recursive: true });
    await writeFile(join(outputDirectory, "cache/webpack/kept.bin"), "ok", "utf8");
    await writeFile(join(outputDirectory, "dev/lock"), "dev-lock", "utf8");
    await writeFile(
      join(outputDirectory, "app-path-routes-manifest.json"),
      JSON.stringify({ "/admin/reset-state/route": "/admin/reset-state" }),
      "utf8",
    );

    cleanBuildStaging({
      appRoot: root,
      routeFile,
      buildOutputDirectory: outputDirectory,
    });

    await expect(readFile(routeFile, "utf8")).rejects.toThrow(/ENOENT/);
    await expect(
      readFile(join(outputDirectory, "app-path-routes-manifest.json"), "utf8"),
    ).rejects.toThrow(/ENOENT/);
    await expect(readFile(join(outputDirectory, "cache/webpack/kept.bin"), "utf8")).resolves.toBe(
      "ok",
    );
    await expect(readFile(join(outputDirectory, "dev/lock"), "utf8")).resolves.toBe("dev-lock");

    stageTestResetRoute({ routeDirectory, routeFile });
    expect(await readFile(routeFile, "utf8")).toContain(GENERATED_RESET_ROUTE_MARKER);
    cleanupGeneratedResetRoute({ appRoot: root, routeFile });
    await expect(readFile(routeFile, "utf8")).rejects.toThrow(/ENOENT/);
  });

  it("AC-UMUM.01 verifies route manifests reject leaked /admin/reset-state in regular builds and require it in test builds", async () => {
    const root = await createTempDirectory();
    const outputDirectory = join(root, ".next");

    await mkdir(join(outputDirectory, "server/app/admin/reset-state"), { recursive: true });
    await writeFile(
      join(outputDirectory, "app-path-routes-manifest.json"),
      JSON.stringify({
        "/health/route": "/health",
        "/admin/reset-state/route": "/admin/reset-state",
      }),
      "utf8",
    );
    await writeFile(
      join(outputDirectory, "routes-manifest.json"),
      JSON.stringify({ staticRoutes: [{ page: "/health" }, { page: "/admin/reset-state" }] }),
      "utf8",
    );

    expect(() =>
      verifyBuildManifests({ buildOutputDirectory: outputDirectory, testResetBuild: false }),
    ).toThrow("/admin/reset-state");

    expect(() =>
      verifyBuildManifests({ buildOutputDirectory: outputDirectory, testResetBuild: true }),
    ).not.toThrow();
  });
});
