import { z } from "zod";
import type { StackConfiguration } from "../src/server/config/env";
import type { StorageProvisionerCredentials } from "../src/server/storage/buckets";

const provisionerEnvironmentSchema = z.object({
  S3_PROVISIONER_ACCESS_KEY_ID: z.string().min(5),
  S3_PROVISIONER_SECRET_ACCESS_KEY: z.string().min(8),
});

export function readProvisionerCredentials(
  configuration: StackConfiguration,
): StorageProvisionerCredentials {
  const environment = provisionerEnvironmentSchema.parse(process.env);

  if (
    environment.S3_PROVISIONER_ACCESS_KEY_ID === configuration.s3AccessKeyId ||
    environment.S3_PROVISIONER_SECRET_ACCESS_KEY === configuration.s3SecretAccessKey
  ) {
    throw new Error("Runtime and bucket-provisioner S3 credentials must be separate.");
  }

  return {
    accessKeyId: environment.S3_PROVISIONER_ACCESS_KEY_ID,
    secretAccessKey: environment.S3_PROVISIONER_SECRET_ACCESS_KEY,
  };
}
