import { chmod, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { readStackConfiguration } from "../src/server/config/env";
import type { StackConfiguration, StackName } from "../src/server/config/env";
import type { StorageProvisionerCredentials } from "../src/server/storage/buckets";
import { readProvisionerCredentials } from "./provisioner-credentials";

const resetStorageEnvironmentSchema = z.object({
  RESET_S3_ACCESS_KEY_ID: z.string().min(5),
  RESET_S3_SECRET_ACCESS_KEY: z.string().min(8),
});

function stackName(value: string | undefined): StackName {
  if (value === "work" || value === "test") {
    return value;
  }

  throw new Error("Usage: bun run scripts/render-seaweedfs-config.ts <work|test>");
}

function readOptionalTestResetStorageCredentials(
  name: StackName,
  configuration: StackConfiguration,
  provisionerCredentials: StorageProvisionerCredentials,
): { accessKeyId: string; secretAccessKey: string } | null {
  if (name !== "test") return null;

  const accessKeyId = process.env.RESET_S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.RESET_S3_SECRET_ACCESS_KEY;

  if (!accessKeyId && !secretAccessKey) return null;

  const parsed = resetStorageEnvironmentSchema.parse({
    RESET_S3_ACCESS_KEY_ID: accessKeyId,
    RESET_S3_SECRET_ACCESS_KEY: secretAccessKey,
  });

  if (
    parsed.RESET_S3_ACCESS_KEY_ID === configuration.s3AccessKeyId ||
    parsed.RESET_S3_SECRET_ACCESS_KEY === configuration.s3SecretAccessKey ||
    parsed.RESET_S3_ACCESS_KEY_ID === provisionerCredentials.accessKeyId ||
    parsed.RESET_S3_SECRET_ACCESS_KEY === provisionerCredentials.secretAccessKey
  ) {
    throw new Error(
      "Test reset S3 credentials must be separate from runtime and provisioner keys.",
    );
  }

  return {
    accessKeyId: parsed.RESET_S3_ACCESS_KEY_ID,
    secretAccessKey: parsed.RESET_S3_SECRET_ACCESS_KEY,
  };
}

const name = stackName(process.argv[2]);
const configuration = readStackConfiguration(name);
const provisionerCredentials = readProvisionerCredentials(configuration);

const resetCredentials = readOptionalTestResetStorageCredentials(
  name,
  configuration,
  provisionerCredentials,
);

const bucketActions = [
  `Read:${configuration.s3Bucket}`,
  `List:${configuration.s3Bucket}`,
  `Tagging:${configuration.s3Bucket}`,
  `Write:${configuration.s3Bucket}`,
];

const identities = [
  {
    name: `${name}-archive-runtime`,
    credentials: [
      {
        accessKey: configuration.s3AccessKeyId,
        secretKey: configuration.s3SecretAccessKey,
      },
    ],
    actions: bucketActions,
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

if (resetCredentials) {
  identities.push({
    name: "test-archive-reset",
    credentials: [
      {
        accessKey: resetCredentials.accessKeyId,
        secretKey: resetCredentials.secretAccessKey,
      },
    ],
    actions: bucketActions,
  });
}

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
