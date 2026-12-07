import "server-only";
import { createHash } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { readEnvironment } from "@/server/config";
import { ArchiveObjectStoreError } from "./repository";
import { classifyStorageError } from "./seaweedfs-errors";
import type { ArchiveObjectStore, ObjectMetadata } from "./types";

const defaultRequestTimeoutMs = 5_000;

export type SeaweedFsStorageConfig = {
  endpoint: string;
  region: string;
  forcePathStyle: boolean;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  requestTimeoutMs?: number;
};

function requireValidConfig(config: SeaweedFsStorageConfig): SeaweedFsStorageConfig {
  if (
    !config.endpoint ||
    !config.region ||
    !config.bucket ||
    !config.accessKeyId ||
    !config.secretAccessKey
  ) {
    throw new ArchiveObjectStoreError(
      "STORAGE_UNAVAILABLE",
      "Konfigurasi penyimpanan arsip belum lengkap.",
    );
  }

  return config;
}

function createS3Client(config: SeaweedFsStorageConfig): S3Client {
  const valid = requireValidConfig(config);

  return new S3Client({
    endpoint: valid.endpoint,
    region: valid.region,
    forcePathStyle: valid.forcePathStyle,
    maxAttempts: 1,
    credentials: {
      accessKeyId: valid.accessKeyId,
      secretAccessKey: valid.secretAccessKey,
    },
  });
}

function createManagedObjectStream(
  rawStream: ReadableStream,
  client: S3Client,
): ReadableStream<Uint8Array> {
  const reader = rawStream.getReader();
  let closed = false;

  const closeResources = (): void => {
    if (closed) return;

    closed = true;

    try {
      reader.releaseLock();
    } catch {
      // Lock may already be released after stream termination.
    }

    client.destroy();
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const result = await reader.read();

        if (result.done) {
          closeResources();
          controller.close();

          return;
        }

        if (result.value instanceof Uint8Array) {
          controller.enqueue(result.value);
        }
      } catch (error) {
        closeResources();
        controller.error(classifyStorageError("open", error));
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } finally {
        closeResources();
      }
    },
  });
}

export function createSeaweedFsArchiveObjectStoreFromEnvironment(): SeaweedFsArchiveObjectStore {
  const environment = readEnvironment();

  return new SeaweedFsArchiveObjectStore({
    endpoint: environment.S3_ENDPOINT ?? "",
    region: environment.S3_REGION ?? "",
    forcePathStyle: environment.S3_FORCE_PATH_STYLE === "true",
    bucket: environment.S3_BUCKET ?? "",
    accessKeyId: environment.S3_ACCESS_KEY_ID ?? "",
    secretAccessKey: environment.S3_SECRET_ACCESS_KEY ?? "",
  });
}

export class SeaweedFsArchiveObjectStore implements ArchiveObjectStore {
  private readonly timeoutMs: number;

  constructor(private readonly config: SeaweedFsStorageConfig) {
    this.timeoutMs = config.requestTimeoutMs ?? defaultRequestTimeoutMs;
  }

  async put(key: string, file: File, contentSha256: string): Promise<void> {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const actualSha256 = createHash("sha256").update(bytes).digest("hex");

    if (actualSha256 !== contentSha256) {
      throw new ArchiveObjectStoreError("STORAGE_UNAVAILABLE", "Checksum berkas tidak cocok.");
    }

    const client = createS3Client(this.config);

    try {
      await client.send(
        new PutObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
          Body: bytes,
          ContentType: file.type || undefined,
          ContentLength: bytes.byteLength,
          ContentMD5: createHash("md5").update(bytes).digest("base64"),
          Metadata: { sha256: contentSha256 },
        }),
        { abortSignal: AbortSignal.timeout(this.timeoutMs) },
      );
    } catch (error) {
      throw classifyStorageError("put", error);
    } finally {
      client.destroy();
    }
  }

  async head(key: string): Promise<ObjectMetadata | null> {
    const client = createS3Client(this.config);

    try {
      const response = await client.send(
        new HeadObjectCommand({ Bucket: this.config.bucket, Key: key }),
        { abortSignal: AbortSignal.timeout(this.timeoutMs) },
      );

      if (response.ContentLength === undefined) {
        throw new ArchiveObjectStoreError(
          "STORAGE_UNAVAILABLE",
          "Metadata ukuran objek arsip tidak lengkap.",
        );
      }

      return {
        sizeBytes: response.ContentLength,
        contentSha256: response.Metadata?.sha256 ?? null,
        contentType: response.ContentType ?? null,
      };
    } catch (error) {
      const classified = classifyStorageError("head", error);

      if (classified.code === "OBJECT_NOT_FOUND") {
        await this.checkBucket();

        return null;
      }

      throw classified;
    } finally {
      client.destroy();
    }
  }

  async open(key: string): Promise<ReadableStream<Uint8Array>> {
    const client = createS3Client(this.config);

    try {
      const response = await client.send(
        new GetObjectCommand({ Bucket: this.config.bucket, Key: key }),
        { abortSignal: AbortSignal.timeout(this.timeoutMs) },
      );

      if (!response.Body) {
        client.destroy();
        throw new ArchiveObjectStoreError("STORAGE_UNAVAILABLE", "Isi objek arsip kosong.");
      }

      return createManagedObjectStream(response.Body.transformToWebStream(), client);
    } catch (error) {
      client.destroy();
      throw classifyStorageError("open", error);
    }
  }

  async delete(key: string): Promise<void> {
    const client = createS3Client(this.config);

    try {
      await client.send(new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key }), {
        abortSignal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const classified = classifyStorageError("delete", error);

      if (classified.code === "OBJECT_NOT_FOUND") return;

      throw classified;
    } finally {
      client.destroy();
    }
  }

  async checkBucket(): Promise<void> {
    const client = createS3Client(this.config);

    try {
      await client.send(new HeadBucketCommand({ Bucket: this.config.bucket }), {
        abortSignal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw classifyStorageError("checkBucket", error);
    } finally {
      client.destroy();
    }
  }
}
