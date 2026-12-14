import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { z } from "zod";
import type { StackName } from "../src/server/config/env";

const dockerContextsSchema = z.array(
  z.object({
    Endpoints: z
      .object({
        docker: z.object({ Host: z.string().optional() }).optional(),
      })
      .optional(),
  }),
);

function stackName(value: string | undefined): StackName {
  if (value === "work" || value === "test") {
    return value;
  }

  throw new Error("Usage: bun run scripts/compose-up.ts <work|test>");
}

function currentDockerHost(): string | null {
  if (process.env.DOCKER_HOST) {
    return process.env.DOCKER_HOST;
  }

  try {
    const output = execFileSync("docker", ["context", "inspect"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });

    const contexts = dockerContextsSchema.parse(JSON.parse(output));

    return contexts[0]?.Endpoints?.docker?.Host ?? null;
  } catch {
    return null;
  }
}

function composeEnvironment(): NodeJS.ProcessEnv {
  const environment = { ...process.env };

  const dockerHost = currentDockerHost();

  const isWslDockerEndpoint =
    dockerHost === "tcp://127.0.0.1:2375" || dockerHost === "tcp://localhost:2375";

  if (process.platform !== "win32" || !isWslDockerEndpoint) {
    return environment;
  }

  const windowsConfigRoot = resolve(".local", "seaweedfs").replaceAll("\\", "/");

  const linuxConfigRoot = execFileSync("wsl.exe", ["--", "wslpath", "-a", windowsConfigRoot], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();

  if (!linuxConfigRoot.startsWith("/")) {
    throw new Error(`WSL returned an invalid SeaweedFS config path: ${linuxConfigRoot}`);
  }

  environment.SEAWEEDFS_CONFIG_ROOT = linuxConfigRoot;

  return environment;
}

const name = stackName(process.argv.at(-1));
const environment = composeEnvironment();
const envFile = name === "work" ? ".env.local" : ".env.test.local";

execFileSync(
  "docker",
  ["compose", "--env-file", envFile, "-p", `next-fkg-${name}`, "--profile", name, "up", "-d"],
  { env: environment, stdio: "inherit" },
);
