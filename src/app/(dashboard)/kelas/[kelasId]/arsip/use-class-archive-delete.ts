"use client";

import { useRef, useState } from "react";
import {
  ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
  type ArchiveEntry,
  type ArchiveMutation,
  type DeleteArchiveInput,
  type UUID,
} from "@/modules/archive/client";
import type { Result } from "@/modules/shared";
import {
  formatArchiveKindLabel,
  resolveDeleteRequestId,
  type UncertainArchiveDelete,
} from "./class-archive-helpers";
import type { ArchiveFeedback, PendingArchiveDelete } from "./class-archive-types";

type UseClassArchiveDeleteOptions = {
  classId: UUID;
  onRemove?: (input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>;
  onCheckOperation?: (requestId: UUID) => Promise<Result<ArchiveMutation>>;
  onCommitDeleted: (archiveId: UUID) => Promise<void>;
};

function upsertPendingDelete(
  current: PendingArchiveDelete[],
  nextItem: PendingArchiveDelete,
): PendingArchiveDelete[] {
  const targetArchiveId = nextItem.archiveId.toLowerCase();
  const remaining = current.filter((item) => item.archiveId.toLowerCase() !== targetArchiveId);

  return [...remaining, nextItem];
}

function removePendingDeleteByRequestId(
  current: PendingArchiveDelete[],
  requestId: UUID,
): PendingArchiveDelete[] {
  const targetId = requestId.toLowerCase();

  return current.filter((item) => item.requestId.toLowerCase() !== targetId);
}

export function useClassArchiveDelete({
  classId,
  onRemove,
  onCheckOperation,
  onCommitDeleted,
}: UseClassArchiveDeleteOptions) {
  const [deleteTarget, setDeleteTarget] = useState<ArchiveEntry | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [checkingDeleteRequestId, setCheckingDeleteRequestId] = useState<UUID | null>(null);
  const [pendingDeletes, setPendingDeletes] = useState<PendingArchiveDelete[]>([]);
  const [deleteFeedback, setDeleteFeedback] = useState<ArchiveFeedback | null>(null);
  const uncertainDeletesRef = useRef(new Map<string, UncertainArchiveDelete>());

  function requestDelete(entry: ArchiveEntry): void {
    if (isDeleting) return;

    setDeleteFeedback(null);
    setDeleteTarget(entry);
  }

  function cancelDelete(): void {
    if (isDeleting) return;

    setDeleteTarget(null);
  }

  async function applyRemoveMutation(
    target: ArchiveEntry,
    mutation: ArchiveMutation,
  ): Promise<void> {
    if (mutation.status === "completed") {
      await onCommitDeleted(mutation.archiveId);
      setDeleteFeedback({
        tone: "success",
        message: `Dokumen ${formatArchiveKindLabel(target.kind)} (${target.fileName}) berhasil dihapus.`,
      });

      return;
    }

    if (mutation.status === "pending") {
      setPendingDeletes((current) =>
        upsertPendingDelete(current, {
          requestId: mutation.requestId,
          archiveId: target.id,
          kind: target.kind,
          fileName: target.fileName,
          message: "Penghapusan berkas sedang diproses dan menunggu konfirmasi penyimpanan.",
        }),
      );

      return;
    }

    setDeleteFeedback({
      tone: "error",
      message: mutation.message || ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
    });
  }

  async function confirmDelete(): Promise<void> {
    if (!deleteTarget || !onRemove || isDeleting) return;

    const target = deleteTarget;
    const targetKey = `${classId.toLowerCase()}:${target.id.toLowerCase()}`;

    const requestId = resolveDeleteRequestId(
      uncertainDeletesRef.current.get(targetKey) ?? null,
      classId,
      target.id,
    );

    setIsDeleting(true);
    setDeleteFeedback(null);

    try {
      const result = await onRemove({
        classId,
        archiveId: target.id,
        requestId,
      });

      uncertainDeletesRef.current.delete(targetKey);
      setDeleteTarget(null);

      if (!result.ok) {
        setDeleteFeedback({ tone: "error", message: result.error.message });

        return;
      }

      await applyRemoveMutation(target, result.data);
    } catch {
      uncertainDeletesRef.current.set(targetKey, { classId, archiveId: target.id, requestId });
      setDeleteTarget(null);
      setDeleteFeedback({ tone: "error", message: ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE });
    } finally {
      setIsDeleting(false);
    }
  }

  async function applyCheckedDeleteMutation(
    pending: PendingArchiveDelete,
    mutation: ArchiveMutation,
  ): Promise<void> {
    if (mutation.status === "pending") {
      setPendingDeletes((current) =>
        upsertPendingDelete(current, {
          ...pending,
          requestId: mutation.requestId,
          message:
            "Penghapusan masih dalam proses verifikasi penyimpanan. Periksa kembali beberapa saat lagi.",
        }),
      );

      return;
    }

    setPendingDeletes((current) => removePendingDeleteByRequestId(current, pending.requestId));

    if (mutation.status === "completed") {
      await onCommitDeleted(mutation.archiveId);
      setDeleteFeedback({
        tone: "success",
        message: `Dokumen ${formatArchiveKindLabel(pending.kind)} (${pending.fileName}) berhasil dikonfirmasi terhapus.`,
      });

      return;
    }

    setDeleteFeedback({
      tone: "error",
      message: mutation.message || ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
    });
  }

  async function checkPendingDelete(requestId: UUID): Promise<void> {
    if (!onCheckOperation || checkingDeleteRequestId !== null) return;

    const pending = pendingDeletes.find(
      (item) => item.requestId.toLowerCase() === requestId.toLowerCase(),
    );

    if (!pending) return;

    setCheckingDeleteRequestId(requestId);
    setDeleteFeedback(null);

    try {
      const result = await onCheckOperation(requestId);

      if (!result.ok) {
        setDeleteFeedback({ tone: "error", message: result.error.message });

        return;
      }

      await applyCheckedDeleteMutation(pending, result.data);
    } catch {
      setDeleteFeedback({ tone: "error", message: ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE });
    } finally {
      setCheckingDeleteRequestId(null);
    }
  }

  return {
    deleteTarget,
    isDeleting,
    checkingDeleteRequestId,
    pendingDeletes,
    deleteFeedback,
    requestDelete,
    cancelDelete,
    confirmDelete,
    checkPendingDelete,
  };
}
