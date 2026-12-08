import { createHash, randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { expect } from "@playwright/test";
import postgres from "postgres";
import { z } from "zod";

const archiveTestEnvironmentSchema = z.object({
  DATABASE_URL: z.string().url(),
  DATABASE_MIGRATION_URL: z.string().url(),
  S3_ENDPOINT: z.string().url(),
  S3_REGION: z.string().min(1),
  S3_FORCE_PATH_STYLE: z.string(),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
});

const multipartPendingSchema = z.object({
  kind: z.enum(["dhk", "dhun"]),
  requestId: z.uuid(),
});

export type ArchiveTestEnvironment = z.infer<typeof archiveTestEnvironmentSchema>;

export const VALID_PDF_V1_BYTES = new TextEncoder().encode("%PDF-1.7 arsip dhk versi 1");

export const VALID_PDF_V2_BYTES = new TextEncoder().encode("%PDF-1.7 arsip dhun versi 2");

export const VALID_JPEG_V2_BYTES = Uint8Array.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

export const VALID_PNG_DHUN_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

export const CLASS_B_SEED_PDF_BYTES = new TextEncoder().encode("%PDF-1.7 kelas b existing");

export function readArchiveTestEnvironment(): ArchiveTestEnvironment {
  return archiveTestEnvironmentSchema.parse(process.env);
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function createTestS3Client(environment: ArchiveTestEnvironment): S3Client {
  return new S3Client({
    endpoint: environment.S3_ENDPOINT,
    region: environment.S3_REGION,
    forcePathStyle: environment.S3_FORCE_PATH_STYLE === "true",
    maxAttempts: 1,
    credentials: {
      accessKeyId: environment.S3_ACCESS_KEY_ID,
      secretAccessKey: environment.S3_SECRET_ACCESS_KEY,
    },
  });
}

export async function putTestArchiveObject(
  environment: ArchiveTestEnvironment,
  key: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<void> {
  const client = createTestS3Client(environment);
  const checksum = sha256Hex(bytes);

  try {
    await client.send(
      new PutObjectCommand({
        Bucket: environment.S3_BUCKET,
        Key: key,
        Body: bytes,
        ContentType: contentType,
        ContentLength: bytes.byteLength,
        ContentMD5: createHash("md5").update(bytes).digest("base64"),
        Metadata: { sha256: checksum },
      }),
      { abortSignal: AbortSignal.timeout(5_000) },
    );
  } finally {
    client.destroy();
  }
}

export async function deleteTestArchiveObjects(
  environment: ArchiveTestEnvironment,
  keys: Iterable<string>,
): Promise<void> {
  const client = createTestS3Client(environment);

  try {
    for (const key of keys) {
      await client
        .send(new DeleteObjectCommand({ Bucket: environment.S3_BUCKET, Key: key }), {
          abortSignal: AbortSignal.timeout(5_000),
        })
        .catch(() => undefined);
    }
  } finally {
    client.destroy();
  }
}

export type ParsedMultipartUpload = {
  kind: "dhk" | "dhun";
  requestId: string;
  fileName: string;
  fileType: string;
  bytes: Uint8Array;
  hasStreamBytes: boolean;
};

async function resolveMultipartFileBytes(
  file: File,
  fallbackFileBytes?: Uint8Array,
): Promise<{ bytes: Uint8Array; hasStreamBytes: boolean }> {
  const rawBytes = new Uint8Array(await file.arrayBuffer());

  if (rawBytes.byteLength > 0) {
    return { bytes: rawBytes, hasStreamBytes: true };
  }

  // Playwright WebKit's route.request().postDataBuffer() omits File stream bytes while keeping headers.
  if (fallbackFileBytes && fallbackFileBytes.byteLength > 0) {
    return { bytes: fallbackFileBytes, hasStreamBytes: false };
  }

  throw new Error("Intercepted multipart upload did not contain file bytes.");
}

export async function parseMultipartUploadFields(
  postDataBuffer: Buffer | null,
  contentTypeHeader: string | undefined,
  fallbackFileBytes?: Uint8Array,
): Promise<ParsedMultipartUpload> {
  if (!postDataBuffer || !contentTypeHeader) {
    throw new Error("Intercepted upload request is missing multipart payload or content-type.");
  }

  const formData = await new Response(new Uint8Array(postDataBuffer), {
    headers: { "Content-Type": contentTypeHeader },
  }).formData();

  const parsedFields = multipartPendingSchema.safeParse({
    kind: formData.get("kind"),
    requestId: formData.get("requestId"),
  });

  const file = formData.get("file");

  if (!parsedFields.success || !(file instanceof File)) {
    throw new Error("Multipart formData did not contain valid kind, requestId, and file.");
  }

  const resolvedBytes = await resolveMultipartFileBytes(file, fallbackFileBytes);

  return {
    kind: parsedFields.data.kind,
    requestId: parsedFields.data.requestId.toLowerCase(),
    fileName: file.name,
    fileType: file.type,
    bytes: resolvedBytes.bytes,
    hasStreamBytes: resolvedBytes.hasStreamBytes,
  };
}

export async function seedPendingUploadFromMultipart(
  environment: ArchiveTestEnvironment,
  administratorId: string,
  classId: string,
  postDataBuffer: Buffer | null,
  contentTypeHeader: string | undefined,
  fallbackFileBytes?: Uint8Array,
): Promise<{ requestId: string; objectKey: string }> {
  const fields = await parseMultipartUploadFields(
    postDataBuffer,
    contentTypeHeader,
    fallbackFileBytes,
  );

  const objectKey = `archive/${classId.toLowerCase()}/${fields.requestId}`;
  const contentSha256 = sha256Hex(fields.bytes);

  await putTestArchiveObject(environment, objectKey, fields.bytes, fields.fileType);

  const database = postgres(environment.DATABASE_URL, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        INSERT INTO academic.arsip_operasi (
          id, kelas_id, actor_id, operation, archive_id, jenis_dokumen, object_key,
          filename, content_type, size_bytes, content_sha256, state, last_error_code, next_attempt_at
        ) VALUES (
          ${fields.requestId}, ${classId}, ${administratorId}, 'upload', ${randomUUID()},
          ${fields.kind}, ${objectKey}, ${fields.fileName}, ${fields.fileType},
          ${fields.bytes.byteLength}, ${contentSha256}, 'pending', 'TIMEOUT', now() + interval '10 minutes'
        )
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }

  return { requestId: fields.requestId, objectKey };
}

export async function triggerAndWaitForPendingReconciliation(
  environment: ArchiveTestEnvironment,
  requestId: string,
): Promise<void> {
  const migrationDb = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });

  try {
    await migrationDb`
      UPDATE academic.arsip_operasi
      SET next_attempt_at = now() - interval '1 second'
      WHERE id = ${requestId} AND state = 'pending'
    `;

    await expect
      .poll(
        async () => {
          const [row] = await migrationDb`
            SELECT state FROM academic.arsip_operasi WHERE id = ${requestId}
          `;

          return row?.state ?? null;
        },
        { timeout: 25_000, intervals: [500] },
      )
      .toBe("succeeded");
  } finally {
    await migrationDb.end({ timeout: 5 });
  }
}

export async function listClassArchiveKeysInDb(
  environment: ArchiveTestEnvironment,
  classId: string,
): Promise<Array<{ fileName: string; objectKey: string }>> {
  const migrationDb = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });

  try {
    const rows = await migrationDb<{ file_name: string; object_key: string }[]>`
      SELECT file_name, object_key
      FROM academic.arsip_dokumen
      WHERE kelas_id = ${classId}
      ORDER BY created_at DESC, id DESC
    `;

    return rows.map((row) => ({ fileName: row.file_name, objectKey: row.object_key }));
  } finally {
    await migrationDb.end({ timeout: 5 });
  }
}

export async function verifySeaweedFsArchiveObject(
  environment: ArchiveTestEnvironment,
  objectKey: string,
  expectedBytes: Uint8Array,
): Promise<void> {
  const client = createTestS3Client(environment);

  try {
    const response = await client.send(
      new GetObjectCommand({ Bucket: environment.S3_BUCKET, Key: objectKey }),
      { abortSignal: AbortSignal.timeout(5_000) },
    );

    if (!response.Body) {
      throw new Error(`Expected non-empty S3 object for ${objectKey}.`);
    }

    const received = await response.Body.transformToByteArray();

    expect(sha256Hex(received)).toBe(sha256Hex(expectedBytes));
  } finally {
    client.destroy();
  }
}
