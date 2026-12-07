import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ArchiveObjectStoreError, MemoryArchiveObjectStore } from "./index";

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

describe("memory archive object store", () => {
  it("stores, inspects, streams, and idempotently deletes objects", async () => {
    const store = new MemoryArchiveObjectStore();
    const bytes = new TextEncoder().encode("%PDF-1.7 test-dhk-content");
    const file = new File([bytes], "DHK_Kelas.pdf", { type: "application/pdf" });
    const checksum = sha256Hex(bytes);
    const key = "archive/class-1/op-1";

    await expect(store.checkBucket()).resolves.toBeUndefined();
    await expect(store.head(key)).resolves.toBeNull();

    await store.put(key, file, checksum);

    await expect(store.head(key)).resolves.toEqual({
      sizeBytes: bytes.byteLength,
      contentSha256: checksum,
      contentType: "application/pdf",
    });

    const stream = await store.open(key);
    const streamedBytes = new Uint8Array(await new Response(stream).arrayBuffer());

    expect(streamedBytes).toEqual(bytes);

    await store.delete(key);
    await expect(store.head(key)).resolves.toBeNull();
    await expect(store.delete(key)).resolves.toBeUndefined();

    await expect(store.open(key)).rejects.toMatchObject({
      name: "ArchiveObjectStoreError",
      code: "OBJECT_NOT_FOUND",
    });
  });

  it("rejects put when content checksum does not match", async () => {
    const store = new MemoryArchiveObjectStore();
    const bytes = new TextEncoder().encode("%PDF-1.7 valid");
    const file = new File([bytes], "DHK.pdf", { type: "application/pdf" });

    await expect(store.put("archive/c/1", file, "0".repeat(64))).rejects.toBeInstanceOf(
      ArchiveObjectStoreError,
    );
  });

  it("holds gated calls and simulates failed, ambiguous, and interrupted responses", async () => {
    const store = new MemoryArchiveObjectStore();
    const bytes = new TextEncoder().encode("%PDF-1.7 ambiguous-upload");
    const file = new File([bytes], "DHK.pdf", { type: "application/pdf" });
    const checksum = sha256Hex(bytes);
    const key = "archive/class-1/op-2";

    let releaseOpen = () => {};

    const openGate = new Promise<void>((resolve) => {
      releaseOpen = resolve;
    });

    store.schedule("put", {
      failWith: { code: "TIMEOUT", message: "Batas waktu habis.", applySideEffect: true },
    });

    await expect(store.put(key, file, checksum)).rejects.toMatchObject({
      name: "ArchiveObjectStoreError",
      code: "TIMEOUT",
    });

    await expect(store.head(key)).resolves.toMatchObject({
      sizeBytes: bytes.byteLength,
      contentSha256: checksum,
    });

    store.schedule("open", { gate: openGate });

    let openSettled = false;

    const pendingOpen = store.open(key).then((stream) => {
      openSettled = true;

      return stream;
    });

    await Promise.resolve();
    expect(openSettled).toBe(false);
    releaseOpen();

    const openedStream = await pendingOpen;

    expect(openSettled).toBe(true);
    expect(new Uint8Array(await new Response(openedStream).arrayBuffer())).toEqual(bytes);

    store.schedule("open", {
      failStreamWith: { code: "STORAGE_UNAVAILABLE", message: "Koneksi terputus." },
    });

    const brokenStream = await store.open(key);

    await expect(new Response(brokenStream).arrayBuffer()).rejects.toMatchObject({
      name: "ArchiveObjectStoreError",
      code: "STORAGE_UNAVAILABLE",
    });

    store.schedule("delete", {
      failWith: { code: "AMBIGUOUS", message: "Respons hapus terputus.", applySideEffect: false },
    });

    await expect(store.delete(key)).rejects.toMatchObject({
      code: "AMBIGUOUS",
    });
    await expect(store.head(key)).resolves.not.toBeNull();
  });
});
