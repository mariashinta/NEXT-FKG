import { HeadBucketCommand, S3Client, S3ServiceException } from "@aws-sdk/client-s3";
import { z } from "zod";
import type { ResetRuntimeEnvironment, ResetTargetCheckResult } from "./reset-types";

const authSettingsSchema = z.object({ disable_signup: z.boolean().optional() });

export function combineAbortSignal(timeoutMs: number, signal?: AbortSignal): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);

  return signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
}

async function checkAuthSettings(
  supabaseUrl: string,
  publishableKey: string,
  signal: AbortSignal,
): Promise<ResetTargetCheckResult> {
  const response = await fetch(new URL("/auth/v1/settings", supabaseUrl), {
    headers: { apikey: publishableKey },
    cache: "no-store",
    signal,
  });

  try {
    if (response.status === 401 || response.status === 403) return { status: "mismatch" };

    if (!response.ok) return { status: "unavailable" };

    const parsed = authSettingsSchema.safeParse(await response.json());

    if (!parsed.success || parsed.data.disable_signup !== true) {
      return { status: "mismatch" };
    }

    return { status: "ok" };
  } finally {
    if (!response.bodyUsed) await response.body?.cancel();
  }
}

async function checkAuthAdminAccess(
  supabaseUrl: string,
  adminKey: string,
  signal: AbortSignal,
): Promise<ResetTargetCheckResult> {
  const response = await fetch(new URL("/auth/v1/admin/users?page=1&per_page=1", supabaseUrl), {
    headers: { apikey: adminKey, authorization: `Bearer ${adminKey}` },
    cache: "no-store",
    signal,
  });

  try {
    if (response.status === 401 || response.status === 403) return { status: "mismatch" };

    return response.ok ? { status: "ok" } : { status: "unavailable" };
  } finally {
    if (!response.bodyUsed) await response.body?.cancel();
  }
}

export async function verifyLiveAuthTarget(
  config: ResetRuntimeEnvironment,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<ResetTargetCheckResult> {
  if (!config.supabaseUrl || !config.supabasePublishableKey || !config.supabaseAuthAdminKey) {
    return { status: "mismatch" };
  }

  const combinedSignal = combineAbortSignal(timeoutMs, signal);

  try {
    const settingsCheck = await checkAuthSettings(
      config.supabaseUrl,
      config.supabasePublishableKey,
      combinedSignal,
    );

    if (settingsCheck.status !== "ok") return settingsCheck;

    return await checkAuthAdminAccess(
      config.supabaseUrl,
      config.supabaseAuthAdminKey,
      combinedSignal,
    );
  } catch {
    return { status: "unavailable" };
  }
}

function createResetS3Client(config: ResetRuntimeEnvironment): S3Client | null {
  if (
    !config.s3Endpoint ||
    !config.s3Region ||
    !config.s3Bucket ||
    !config.resetS3AccessKeyId ||
    !config.resetS3SecretAccessKey
  ) {
    return null;
  }

  return new S3Client({
    endpoint: config.s3Endpoint,
    region: config.s3Region,
    forcePathStyle: config.s3ForcePathStyle === "true",
    maxAttempts: 1,
    credentials: {
      accessKeyId: config.resetS3AccessKeyId,
      secretAccessKey: config.resetS3SecretAccessKey,
    },
  });
}

export async function verifyLiveStorageTarget(
  config: ResetRuntimeEnvironment,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<ResetTargetCheckResult> {
  const client = createResetS3Client(config);

  if (!client || !config.s3Bucket) return { status: "mismatch" };

  try {
    await client.send(new HeadBucketCommand({ Bucket: config.s3Bucket }), {
      abortSignal: combineAbortSignal(timeoutMs, signal),
    });

    return { status: "ok" };
  } catch (error) {
    if (error instanceof Error && S3ServiceException.isInstance(error)) {
      const status = error.$metadata.httpStatusCode;

      if (status === 403 || status === 404) return { status: "mismatch" };
    }

    return { status: "unavailable" };
  } finally {
    client.destroy();
  }
}
