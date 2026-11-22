import { createHash, randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { ensureArchiveBucket, getStorageHttpStatus } from "../src/server/storage/buckets";
import { readStackConfiguration } from "../src/server/config/env";
import type { StackName } from "../src/server/config/env";
import { readProvisionerCredentials } from "./provisioner-credentials";

function stackName(value: string | undefined): StackName {
  if (value === "work" || value === "test") {
    return value;
  }

  throw new Error("Usage: bun run scripts/provision-storage.ts <work|test>");
}

const name = stackName(process.argv[2]);
const configuration = readStackConfiguration(name);
const provisionerCredentials = readProvisionerCredentials(configuration);
const attempts = 30;

async function verifyRuntimeObjectAccess(): Promise<void> {
  const client = new S3Client({
    endpoint: configuration.s3Endpoint,
    region: configuration.s3Region,
    forcePathStyle: configuration.s3ForcePathStyle,
    maxAttempts: 1,
    credentials: {
      accessKeyId: configuration.s3AccessKeyId,
      secretAccessKey: configuration.s3SecretAccessKey,
    },
  });

  const body = Buffer.from(`NEXT-FKG storage readiness ${randomUUID()}`);
  const key = `stack-readiness/${randomUUID()}.txt`;
  const checksum = createHash("sha256").update(body).digest("hex");
  let objectWasUploaded = false;

  try {
    await client.send(
      new PutObjectCommand({
        Bucket: configuration.s3Bucket,
        Key: key,
        Body: body,
        ContentMD5: createHash("md5").update(body).digest("base64"),
        Metadata: { sha256: checksum },
      }),
      { abortSignal: AbortSignal.timeout(5_000) },
    );
    objectWasUploaded = true;

    const object = await client.send(
      new GetObjectCommand({ Bucket: configuration.s3Bucket, Key: key }),
      { abortSignal: AbortSignal.timeout(5_000) },
    );

    if (!object.Body) {
      throw new Error("SeaweedFS returned an empty readiness object.");
    }

    const received = await object.Body.transformToByteArray();

    if (createHash("sha256").update(received).digest("hex") !== checksum) {
      throw new Error("SeaweedFS readiness checksum did not match.");
    }
  } finally {
    try {
      if (objectWasUploaded) {
        await client.send(new DeleteObjectCommand({ Bucket: configuration.s3Bucket, Key: key }), {
          abortSignal: AbortSignal.timeout(5_000),
        });
      }
    } finally {
      client.destroy();
    }
  }
}

for (let attempt = 1; attempt <= attempts; attempt += 1) {
  try {
    await ensureArchiveBucket(configuration, provisionerCredentials);
    await verifyRuntimeObjectAccess();
    console.info(`Private archive bucket is ready for the ${name} stack.`);
    process.exitCode = 0;
    break;
  } catch (error) {
    if (!(error instanceof Error)) {
      throw error;
    }

    const status = getStorageHttpStatus(error);

    if ((status !== undefined && status < 500) || attempt === attempts) {
      throw error;
    }

    await new Promise((resolveDelay) => setTimeout(resolveDelay, 1_000));
  }
}
