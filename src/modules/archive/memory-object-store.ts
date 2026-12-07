import { ArchiveObjectStoreError } from "./repository";
import type { ArchiveObjectStoreErrorCode } from "./repository";
import type { ArchiveObjectStore, ObjectMetadata } from "./types";

export type ArchiveObjectOperation = "put" | "head" | "open" | "delete" | "checkBucket";

export type SimulatedOperationBehavior = {
  gate?: Promise<void>;
  failWith?: {
    code: ArchiveObjectStoreErrorCode;
    message?: string;
    applySideEffect?: boolean;
  };
  failStreamWith?: {
    code: ArchiveObjectStoreErrorCode;
    message?: string;
  };
};

type StoredObject = {
  bytes: Uint8Array;
  metadata: ObjectMetadata;
};

async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);

  const digest = await globalThis.crypto.subtle.digest("SHA-256", copy.buffer);

  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function simulationError(
  failure: NonNullable<
    SimulatedOperationBehavior["failWith"] | SimulatedOperationBehavior["failStreamWith"]
  >,
): ArchiveObjectStoreError {
  return new ArchiveObjectStoreError(
    failure.code,
    failure.message ?? "Simulasi gangguan penyimpanan arsip.",
  );
}

function createReadableObjectStream(
  bytes: Uint8Array,
  streamFailure: SimulatedOperationBehavior["failStreamWith"],
): ReadableStream<Uint8Array> {
  const splitPoint = Math.max(1, Math.floor(bytes.byteLength / 2));
  let emittedPrefix = false;

  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (!streamFailure) {
        controller.enqueue(bytes);
        controller.close();

        return;
      }

      if (!emittedPrefix) {
        emittedPrefix = true;
        controller.enqueue(bytes.slice(0, splitPoint));

        return;
      }

      controller.error(simulationError(streamFailure));
    },
  });
}

export class MemoryArchiveObjectStore implements ArchiveObjectStore {
  private readonly objects = new Map<string, StoredObject>();
  private readonly scheduled = new Map<ArchiveObjectOperation, SimulatedOperationBehavior[]>();

  schedule(operation: ArchiveObjectOperation, behavior: SimulatedOperationBehavior): void {
    const queue = this.scheduled.get(operation) ?? [];
    queue.push(behavior);
    this.scheduled.set(operation, queue);
  }

  private async takeScheduled(
    operation: ArchiveObjectOperation,
  ): Promise<SimulatedOperationBehavior | undefined> {
    const behavior = this.scheduled.get(operation)?.shift();

    if (behavior?.gate) {
      await behavior.gate;
    }

    return behavior;
  }

  async put(key: string, file: File, contentSha256: string): Promise<void> {
    const behavior = await this.takeScheduled("put");

    if (behavior?.failWith && !behavior.failWith.applySideEffect) {
      throw simulationError(behavior.failWith);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const actualSha256 = await computeSha256Hex(bytes);

    if (actualSha256 !== contentSha256) {
      throw new ArchiveObjectStoreError("STORAGE_UNAVAILABLE", "Checksum berkas tidak cocok.");
    }

    this.objects.set(key, {
      bytes,
      metadata: {
        sizeBytes: bytes.byteLength,
        contentSha256: actualSha256,
        contentType: file.type || null,
      },
    });

    if (behavior?.failWith) {
      throw simulationError(behavior.failWith);
    }
  }

  async head(key: string): Promise<ObjectMetadata | null> {
    const behavior = await this.takeScheduled("head");

    if (behavior?.failWith) {
      throw simulationError(behavior.failWith);
    }

    const entry = this.objects.get(key);

    if (!entry) return null;

    return { ...entry.metadata };
  }

  async open(key: string): Promise<ReadableStream<Uint8Array>> {
    const behavior = await this.takeScheduled("open");

    if (behavior?.failWith) {
      throw simulationError(behavior.failWith);
    }

    const entry = this.objects.get(key);

    if (!entry) {
      throw new ArchiveObjectStoreError("OBJECT_NOT_FOUND", "Objek arsip tidak ditemukan.");
    }

    return createReadableObjectStream(new Uint8Array(entry.bytes), behavior?.failStreamWith);
  }

  async delete(key: string): Promise<void> {
    const behavior = await this.takeScheduled("delete");

    if (behavior?.failWith && !behavior.failWith.applySideEffect) {
      throw simulationError(behavior.failWith);
    }

    this.objects.delete(key);

    if (behavior?.failWith) {
      throw simulationError(behavior.failWith);
    }
  }

  async checkBucket(): Promise<void> {
    const behavior = await this.takeScheduled("checkBucket");

    if (behavior?.failWith) {
      throw simulationError(behavior.failWith);
    }
  }
}
