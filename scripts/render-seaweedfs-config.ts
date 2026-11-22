import { chmod, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { readStackConfiguration } from "../src/server/config/env";
import type { StackName } from "../src/server/config/env";
import { readProvisionerCredentials } from "./provisioner-credentials";

function stackName(value: string | undefined): StackName {
  if (value === "work" || value === "test") {
    return value;
  }

  throw new Error("Usage: bun run scripts/render-seaweedfs-config.ts <work|test>");
}

const name = stackName(process.argv[2]);
const configuration = readStackConfiguration(name);
const provisionerCredentials = readProvisionerCredentials(configuration);

const identities = [
  {
    name: `${name}-archive-runtime`,
    credentials: [
      {
        accessKey: configuration.s3AccessKeyId,
        secretKey: configuration.s3SecretAccessKey,
      },
    ],
    actions: [
      `Read:${configuration.s3Bucket}`,
      `List:${configuration.s3Bucket}`,
      `Tagging:${configuration.s3Bucket}`,
      `Write:${configuration.s3Bucket}`,
    ],
  },
  {
    name: `${name}-bucket-provisioner`,
    credentials: [
      {
        accessKey: provisionerCredentials.accessKeyId,
        secretKey: provisionerCredentials.secretAccessKey,
      },
    ],
    actions: ["Admin"],
  },
];

const configurationPath = resolve(".local", "seaweedfs", name, "s3.json");

const configurationDirectory = resolve(".local", "seaweedfs", name);

await mkdir(configurationDirectory, { recursive: true, mode: 0o700 });

await chmod(configurationDirectory, 0o700);

await writeFile(configurationPath, JSON.stringify({ identities }, null, 2), {
  encoding: "utf8",
  mode: 0o600,
});

await chmod(configurationPath, 0o600);

console.info(`Generated private SeaweedFS access config for the ${name} stack.`);
