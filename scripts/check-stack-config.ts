import { readStackConfiguration } from "../src/server/config/env";
import type { StackName } from "../src/server/config/env";

function stackName(value: string | undefined): StackName {
  if (value === "work" || value === "test") {
    return value;
  }

  throw new Error("Usage: bun run scripts/check-stack-config.ts <work|test>");
}

const name = stackName(process.argv[2]);

readStackConfiguration(name);

console.info(`${name} stack configuration is valid.`);
