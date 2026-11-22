import {
  CreateBucketCommand,
  HeadBucketCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import type { StackConfiguration } from "@/server/config/env";

export type StorageProvisionerCredentials = {
  accessKeyId: string;
  secretAccessKey: string;
};

export function getStorageHttpStatus(error: Error): number | undefined {
  if (!S3ServiceException.isInstance(error)) {
    return undefined;
  }

  return error.$metadata.httpStatusCode;
}

export async function ensureArchiveBucket(
  configuration: StackConfiguration,
  provisionerCredentials: StorageProvisionerCredentials,
): Promise<void> {
  const client = new S3Client({
    endpoint: configuration.s3Endpoint,
    region: configuration.s3Region,
    forcePathStyle: configuration.s3ForcePathStyle,
    maxAttempts: 1,
    credentials: {
      accessKeyId: provisionerCredentials.accessKeyId,
      secretAccessKey: provisionerCredentials.secretAccessKey,
    },
  });

  try {
    try {
      await client.send(new HeadBucketCommand({ Bucket: configuration.s3Bucket }), {
        abortSignal: AbortSignal.timeout(2_000),
      });

      return;
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !S3ServiceException.isInstance(error) ||
        getStorageHttpStatus(error) !== 404
      ) {
        throw error;
      }
    }

    try {
      await client.send(new CreateBucketCommand({ Bucket: configuration.s3Bucket }), {
        abortSignal: AbortSignal.timeout(2_000),
      });
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !S3ServiceException.isInstance(error) ||
        getStorageHttpStatus(error) !== 409
      ) {
        throw error;
      }
    }
  } finally {
    client.destroy();
  }
}
