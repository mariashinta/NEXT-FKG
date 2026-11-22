import { createHash, randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHealthHandler } from "@/modules/system-operations";
import { createLiveHealthProbes } from "@/modules/system-operations/live-probes";
import { readEnvironment, readStackConfiguration } from "@/server/config";
import { ensureArchiveBucket, getStorageHttpStatus } from "@/server/storage/buckets";

const configuration = readStackConfiguration("test");

const testRuntimeEnvironment = {
  APP_ENV: "test",
  APP_ORIGIN: configuration.appOrigin,
  APP_PORT: configuration.appPort,
  DATABASE_URL: configuration.databaseUrl,
  SUPABASE_URL: configuration.supabaseUrl,
  SUPABASE_PUBLISHABLE_KEY: configuration.supabasePublishableKey,
  S3_ENDPOINT: configuration.s3Endpoint,
  S3_REGION: configuration.s3Region,
  S3_FORCE_PATH_STYLE: String(configuration.s3ForcePathStyle),
  S3_BUCKET: configuration.s3Bucket,
  S3_ACCESS_KEY_ID: configuration.s3AccessKeyId,
  S3_SECRET_ACCESS_KEY: configuration.s3SecretAccessKey,
};

const previousEnvironment = new Map<string, string | undefined>();

async function captureFailure<Value>(operation: Promise<Value>): Promise<Error> {
  try {
    await operation;
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }

    throw new Error("The storage operation failed with a non-error value.", { cause: error });
  }

  throw new Error("Expected the storage operation to fail.");
}

function createRuntimeS3Client(): S3Client {
  return new S3Client({
    endpoint: configuration.s3Endpoint,
    region: configuration.s3Region,
    forcePathStyle: configuration.s3ForcePathStyle,
    maxAttempts: 1,
    credentials: {
      accessKeyId: configuration.s3AccessKeyId,
      secretAccessKey: configuration.s3SecretAccessKey,
    },
  });
}

describe("isolated test services", () => {
  beforeAll(async () => {
    for (const [name, value] of Object.entries(testRuntimeEnvironment)) {
      previousEnvironment.set(name, process.env[name]);
      process.env[name] = value;
    }

    readEnvironment();
    await ensureArchiveBucket(configuration);
  });

  afterAll(() => {
    for (const [name, value] of previousEnvironment) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  });

  it("AC-AUTH-001.01 stack prerequisite: validates configuration and reaches PostgreSQL/Auth", async () => {
    const handler = createHealthHandler(createLiveHealthProbes());
    const response = await handler(new Request(`${configuration.appOrigin}/health`));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      dependencies: { postgres: "ok", supabaseAuth: "ok", seaweedfs: "ok" },
    });
  });

  it("AC-AUTH-001.01 rejects test settings that point to work services", () => {
    const previousEndpoint = process.env.S3_ENDPOINT;

    try {
      process.env.S3_ENDPOINT = "http://127.0.0.1:8333";

      expect(() => readStackConfiguration("test")).toThrow(
        "The test stack must use its assigned local ports and archive bucket.",
      );
    } finally {
      if (previousEndpoint === undefined) {
        delete process.env.S3_ENDPOINT;
      } else {
        process.env.S3_ENDPOINT = previousEndpoint;
      }
    }
  });

  it("AC-AR-001.01 and AC-AR-001.03 storage prerequisite: denies public access, verifies bytes, and distinguishes missing objects from outages", async () => {
    const client = createRuntimeS3Client();
    const key = `stack-check/${randomUUID()}.txt`;
    const missingKey = `stack-check/missing-${randomUUID()}.txt`;
    const body = Buffer.from("NEXT-FKG private storage checksum check");
    const expectedSha256 = createHash("sha256").update(body).digest("hex");
    let objectWasUploaded = false;

    try {
      const anonymousResponse = await fetch(
        `${configuration.s3Endpoint}/${configuration.s3Bucket}/`,
        {
          method: "HEAD",
        },
      );

      expect(anonymousResponse.status).toBe(403);

      const otherBucketError = await captureFailure(
        client.send(new HeadBucketCommand({ Bucket: `${configuration.s3Bucket}-other` })),
      );

      expect(getStorageHttpStatus(otherBucketError)).toBe(403);

      await client.send(
        new PutObjectCommand({
          Bucket: configuration.s3Bucket,
          Key: key,
          Body: body,
          ContentMD5: createHash("md5").update(body).digest("base64"),
          Metadata: { sha256: expectedSha256 },
        }),
        { abortSignal: AbortSignal.timeout(5_000) },
      );
      objectWasUploaded = true;

      const object = await client.send(
        new GetObjectCommand({ Bucket: configuration.s3Bucket, Key: key }),
        { abortSignal: AbortSignal.timeout(5_000) },
      );

      if (!object.Body) {
        throw new Error("SeaweedFS returned an empty object body.");
      }

      const received = await object.Body.transformToByteArray();

      expect(createHash("sha256").update(received).digest("hex")).toBe(expectedSha256);
      expect(object.Metadata?.sha256).toBe(expectedSha256);

      const missingObjectError = await captureFailure(
        client.send(new HeadObjectCommand({ Bucket: configuration.s3Bucket, Key: missingKey })),
      );

      expect(getStorageHttpStatus(missingObjectError)).toBe(404);

      const unavailableClient = new S3Client({
        endpoint: "http://127.0.0.1:9",
        region: configuration.s3Region,
        forcePathStyle: configuration.s3ForcePathStyle,
        maxAttempts: 1,
        credentials: {
          accessKeyId: configuration.s3AccessKeyId,
          secretAccessKey: configuration.s3SecretAccessKey,
        },
      });

      try {
        const unavailableError = await captureFailure(
          unavailableClient.send(
            new HeadObjectCommand({ Bucket: configuration.s3Bucket, Key: key }),
            { abortSignal: AbortSignal.timeout(2_000) },
          ),
        );

        expect(getStorageHttpStatus(unavailableError)).toBeUndefined();
      } finally {
        unavailableClient.destroy();
      }
    } finally {
      if (objectWasUploaded) {
        await client.send(new DeleteObjectCommand({ Bucket: configuration.s3Bucket, Key: key }));
      }

      client.destroy();
    }
  });
});
