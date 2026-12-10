import {
  DeleteObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { createClient } from "@supabase/supabase-js";
import { combineAbortSignal } from "./live-reset-auth-storage";
import { createS3StorageClient } from "./live-reset-verification";
import type { ResetRuntimeEnvironment } from "./reset-types";

const STORAGE_DELETE_BATCH_SIZE = 10;

type AuthUserListResult = {
  data: { users: Array<{ id: string }> };
  error: Error | null;
};

function createBoundedFetch(timeoutMs: number): typeof fetch {
  return (input, init) => {
    const signal = combineAbortSignal(timeoutMs, init?.signal ?? undefined);

    return fetch(input, { ...init, signal });
  };
}

function isMissingObjectError(error: Error): boolean {
  if (!S3ServiceException.isInstance(error)) {
    return false;
  }

  return error.$metadata.httpStatusCode === 404 || error.name === "NoSuchKey";
}

async function listAllBucketKeys(
  client: S3Client,
  bucket: string,
  phaseTimeoutMs: number,
): Promise<string[]> {
  const keys: string[] = [];
  let continuationToken: string | undefined;

  do {
    const response = await client.send(
      new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: continuationToken }),
      { abortSignal: AbortSignal.timeout(phaseTimeoutMs) },
    );

    for (const entry of response.Contents ?? []) {
      if (entry.Key) keys.push(entry.Key);
    }

    continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined;
  } while (continuationToken);

  return keys;
}

async function deleteKeyBatch(
  client: S3Client,
  bucket: string,
  keys: string[],
  phaseTimeoutMs: number,
): Promise<void> {
  for (let index = 0; index < keys.length; index += STORAGE_DELETE_BATCH_SIZE) {
    const batch = keys.slice(index, index + STORAGE_DELETE_BATCH_SIZE);

    const results = await Promise.allSettled(
      batch.map(async (key) => {
        try {
          await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }), {
            abortSignal: AbortSignal.timeout(phaseTimeoutMs),
          });
        } catch (error) {
          if (!(error instanceof Error) || !isMissingObjectError(error)) throw error;
        }
      }),
    );

    for (const result of results) {
      if (result.status === "rejected") throw result.reason;
    }
  }
}

export async function emptyTestStorageBucket(
  config: ResetRuntimeEnvironment,
  phaseTimeoutMs: number,
  probeTimeoutMs: number,
): Promise<void> {
  if (
    !config.s3Endpoint ||
    !config.s3Region ||
    !config.s3Bucket ||
    !config.resetS3AccessKeyId ||
    !config.resetS3SecretAccessKey
  ) {
    throw new Error("Reset storage configuration is incomplete.");
  }

  const bucket = config.s3Bucket;

  const client = createS3StorageClient(
    config.s3Endpoint,
    config.s3Region,
    config.s3ForcePathStyle === "true",
    config.resetS3AccessKeyId,
    config.resetS3SecretAccessKey,
  );

  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }), {
      abortSignal: AbortSignal.timeout(probeTimeoutMs),
    });

    const keys = await listAllBucketKeys(client, bucket, phaseTimeoutMs);

    await deleteKeyBatch(client, bucket, keys, phaseTimeoutMs);

    const remaining = await client.send(new ListObjectsV2Command({ Bucket: bucket, MaxKeys: 1 }), {
      abortSignal: AbortSignal.timeout(probeTimeoutMs),
    });

    if ((remaining.Contents?.length ?? 0) > 0) {
      throw new Error("Test archive bucket still contains objects after reset.");
    }
  } finally {
    client.destroy();
  }
}

async function listAllAuthUserIds(
  listPage: (page: number, perPage: number) => Promise<AuthUserListResult>,
): Promise<string[]> {
  const userIds: string[] = [];

  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await listPage(page, 1000);

    if (error) throw error;

    for (const user of data.users) {
      userIds.push(user.id);
    }

    if (data.users.length < 1000) return userIds;
  }

  throw new Error("Exceeded maximum page limit while listing Auth users for reset.");
}

export async function clearTestAuthAccounts(
  config: ResetRuntimeEnvironment,
  timeoutMs: number,
): Promise<void> {
  if (!config.supabaseUrl || !config.supabaseAuthAdminKey) {
    throw new Error("Supabase Auth admin configuration is incomplete.");
  }

  const auth = createClient(config.supabaseUrl, config.supabaseAuthAdminKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: createBoundedFetch(timeoutMs) },
  });

  const userIds = await listAllAuthUserIds((page, perPage) =>
    auth.auth.admin.listUsers({ page, perPage }),
  );

  for (const userId of userIds) {
    const { error } = await auth.auth.admin.deleteUser(userId);

    if (error && error.status !== 404) {
      throw error;
    }
  }
}
