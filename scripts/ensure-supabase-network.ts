import { execFileSync } from "node:child_process";
import { z } from "zod";
import type { StackName } from "../src/server/config/env";

function stackName(value: string | undefined): StackName {
  if (value === "work" || value === "test") {
    return value;
  }

  throw new Error("Usage: bun run scripts/ensure-supabase-network.ts <work|test>");
}

const name = stackName(process.argv[2]);
const networkName = `next-fkg-${name}-loopback`;
const loopbackOption = "com.docker.network.bridge.host_binding_ipv4";

function inspectNetworkOptions(): Record<string, string> {
  const output = execFileSync(
    "docker",
    ["network", "inspect", "--format", "{{json .Options}}", networkName],
    { encoding: "utf8" },
  );

  return z.record(z.string(), z.string()).parse(JSON.parse(output));
}

try {
  execFileSync(
    "docker",
    [
      "network",
      "create",
      "--driver",
      "bridge",
      "--opt",
      `${loopbackOption}=127.0.0.1`,
      networkName,
    ],
    { stdio: "ignore" },
  );
} catch {
  // An existing network is valid only when its host binding is loopback.
}

const options = inspectNetworkOptions();

if (options[loopbackOption] !== "127.0.0.1") {
  throw new Error(`Docker network ${networkName} must bind published ports to 127.0.0.1.`);
}

console.info(`Supabase ${name} network binds published ports to 127.0.0.1.`);
