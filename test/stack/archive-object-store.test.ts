import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { z } from "zod";
import { afterAll, describe, expect, it } from "vitest";
import { ArchiveObjectStoreError, SeaweedFsArchiveObjectStore } from "@/modules/archive/server";
import { readStackConfiguration } from "@/server/config";

const configuration = readStackConfiguration("test");

function createStore(
  overrides: Partial<{
    endpoint: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    requestTimeoutMs: number;
  }> = {},
): SeaweedFsArchiveObjectStore {
  return new SeaweedFsArchiveObjectStore({
    endpoint: overrides.endpoint ?? configuration.s3Endpoint,
    region: configuration.s3Region,
    forcePathStyle: configuration.s3ForcePathStyle,
    bucket: overrides.bucket ?? configuration.s3Bucket,
    accessKeyId: overrides.accessKeyId ?? configuration.s3AccessKeyId,
    secretAccessKey: overrides.secretAccessKey ?? configuration.s3SecretAccessKey,
    requestTimeoutMs: overrides.requestTimeoutMs ?? 5_000,
  });
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function withLocalServer(
  handler: (pathname: string, sendStatus: (status: number) => void) => void,
  run: (endpoint: string) => Promise<void>,
): Promise<void> {
  const server = createServer((request, response) => {
    const pathname = new URL(request.url ?? "/", "http://127.0.0.1").pathname;

    handler(pathname, (status) => {
      response.statusCode = status;
      response.end();
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = z.object({ port: z.number().int().positive() }).safeParse(server.address());

  if (!address.success) {
    server.close();
    throw new Error("Expected TCP server address.");
  }

  try {
    await run(`http://127.0.0.1:${address.data.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe("SeaweedFS archive object store", () => {
  const uploadedKeys: string[] = [];

  afterAll(async () => {
    const store = createStore();

    for (const key of uploadedKeys) {
      await store.delete(key);
    }
  });

  it("AC-AR-004.02 stores, reads metadata, streams, and deletes objects in SeaweedFS", async () => {
    const store = createStore();
    const key = `archive-stack-test/${randomUUID()}.pdf`;
    const bytes = new TextEncoder().encode("%PDF-1.7 SeaweedFS stream test");
    const checksum = sha256Hex(bytes);
    const file = new File([bytes], "DHK_Uji.pdf", { type: "application/pdf" });

    uploadedKeys.push(key);

    await expect(store.checkBucket()).resolves.toBeUndefined();
    await expect(store.head(key)).resolves.toBeNull();

    await store.put(key, file, checksum);

    await expect(store.head(key)).resolves.toMatchObject({
      sizeBytes: bytes.byteLength,
      contentSha256: checksum,
      contentType: "application/pdf",
    });

    const stream = await store.open(key);
    const received = new Uint8Array(await new Response(stream).arrayBuffer());

    expect(received).toEqual(bytes);

    await store.delete(key);
    await expect(store.head(key)).resolves.toBeNull();
    await expect(store.delete(key)).resolves.toBeUndefined();
    await expect(store.open(key)).rejects.toMatchObject({
      name: "ArchiveObjectStoreError",
      code: "OBJECT_NOT_FOUND",
    });
  });

  it("classifies missing bucket, permission errors, connection failures, and timeouts", async () => {
    const missingKey = `archive-stack-test/missing-${randomUUID()}.pdf`;

    await expect(
      createStore({ bucket: `${configuration.s3Bucket}-other` }).checkBucket(),
    ).rejects.toMatchObject({
      code: "PERMISSION_DENIED",
    });

    await expect(
      createStore({ secretAccessKey: "wrong-secret-key" }).head(missingKey),
    ).rejects.toBeInstanceOf(ArchiveObjectStoreError);

    await expect(
      createStore({ endpoint: "http://127.0.0.1:9", requestTimeoutMs: 1_000 }).open(missingKey),
    ).rejects.toMatchObject({
      code: "STORAGE_UNAVAILABLE",
    });

    await withLocalServer(
      (_pathname, sendStatus) => sendStatus(404),
      async (endpoint) => {
        await expect(createStore({ endpoint }).checkBucket()).rejects.toMatchObject({
          code: "BUCKET_UNAVAILABLE",
        });
      },
    );

    await withLocalServer(
      () => {
        // Hold socket open without responding until requestTimeoutMs aborts.
      },
      async (endpoint) => {
        await expect(
          createStore({ endpoint, requestTimeoutMs: 150 }).open(missingKey),
        ).rejects.toMatchObject({
          code: "TIMEOUT",
        });
      },
    );
  });

  it("distinguishes missing objects in an accessible bucket from a missing bucket on head", async () => {
    const missingKey = `archive-stack-test/missing-${randomUUID()}.pdf`;
    const liveStore = createStore();

    await expect(liveStore.head(missingKey)).resolves.toBeNull();

    await expect(
      createStore({ bucket: `${configuration.s3Bucket}-other` }).head(missingKey),
    ).rejects.toMatchObject({
      code: "PERMISSION_DENIED",
    });

    await withLocalServer(
      (pathname, sendStatus) => {
        const isBucketPath =
          pathname === `/${configuration.s3Bucket}` || pathname === `/${configuration.s3Bucket}/`;

        sendStatus(isBucketPath ? 200 : 404);
      },
      async (endpoint) => {
        await expect(createStore({ endpoint }).head(missingKey)).resolves.toBeNull();
      },
    );

    await withLocalServer(
      (_pathname, sendStatus) => sendStatus(404),
      async (endpoint) => {
        await expect(createStore({ endpoint }).head(missingKey)).rejects.toMatchObject({
          code: "BUCKET_UNAVAILABLE",
        });
      },
    );
  });
});
