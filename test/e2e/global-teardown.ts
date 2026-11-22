import { readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";

const processRegistrySchema = z.object({ pids: z.array(z.number().int().positive()) });

export default async function globalTeardown(): Promise<void> {
  const registryPath = resolve("test-results/e2e-processes.json");

  try {
    const registry = processRegistrySchema.parse(JSON.parse(await readFile(registryPath, "utf8")));

    for (const pid of registry.pids) {
      try {
        process.kill(-pid, "SIGTERM");
      } catch (error) {
        if (!(error instanceof Error) || !("code" in error) || error.code !== "ESRCH") {
          throw error;
        }
      }
    }
  } catch (error) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT") {
      throw error;
    }
  } finally {
    await rm(registryPath, { force: true });
  }
}
