"use client";

import { useRef, useState } from "react";
import type { ArchiveEntry, ArchiveKind, ArchiveMutation } from "@/modules/archive/client";
import { ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE } from "@/modules/archive/client";
import type { Result } from "@/modules/shared";
import {
  buildPendingArchiveEntry,
  createLocalPreviewEntry,
  deriveArchiveStatusSummary,
  prependArchiveEntry,
  resolveUploadRequestId,
  selectClassArchiveEntries,
  validateSelectedArchiveFile,
  type UncertainArchiveUpload,
} from "./class-archive-helpers";
import type {
  ArchiveFeedback,
  ArchiveKindFilter,
  ArchiveScreenError,
  ClassArchiveScreenProps,
  PendingArchiveUpload,
} from "./class-archive-types";

export function useClassArchiveState({
  classItem,
  initialEntries,
  initialError = null,
  initialLastChangedAt = null,
  onUpload,
  onCheckOperation,
  onRefreshHistory,
}: ClassArchiveScreenProps) {
  const [entries, setEntries] = useState<ArchiveEntry[]>(initialEntries);
  const [lastChangedAt, setLastChangedAt] = useState<string | null>(initialLastChangedAt);
  const [hasLoadedHistory, setHasLoadedHistory] = useState(initialError === null);
  const [historyError, setHistoryError] = useState<ArchiveScreenError | null>(initialError);
  const [kindFilter, setKindFilter] = useState<ArchiveKindFilter>("semua");
  const [selectedKind, setSelectedKind] = useState<ArchiveKind | "">("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isCheckingOperation, setIsCheckingOperation] = useState(false);
  const [isRefreshingHistory, setIsRefreshingHistory] = useState(false);
  const [pendingUpload, setPendingUpload] = useState<PendingArchiveUpload | null>(null);
  const [feedback, setFeedback] = useState<ArchiveFeedback | null>(null);
  const uncertainUpload = useRef<UncertainArchiveUpload | null>(null);

  const classEntries = selectClassArchiveEntries(entries, classItem.id);
  const visibleEntries = selectClassArchiveEntries(entries, classItem.id, kindFilter);
  const summary = deriveArchiveStatusSummary(entries, classItem.id, lastChangedAt);
  const isBusy = isUploading || isCheckingOperation;

  function selectKind(kind: ArchiveKind | ""): void {
    if (isBusy) return;

    setSelectedKind(kind);
    setFeedback(null);
  }

  function selectFile(file: File | null): void {
    if (isBusy) return;

    setSelectedFile(file);
    setFeedback(null);
    setFileError(file ? validateSelectedArchiveFile(file) : null);
  }

  async function refreshHistory(): Promise<boolean> {
    if (!onRefreshHistory) return true;

    setIsRefreshingHistory(true);

    try {
      const result = await onRefreshHistory();

      if (!result.ok) {
        setHistoryError(result.error);

        return false;
      }

      setEntries(result.data.entries);
      setLastChangedAt(result.data.lastChangedAt);
      setHasLoadedHistory(true);
      setHistoryError(null);

      return true;
    } catch {
      setHistoryError({
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Riwayat arsip belum dapat dimuat. Coba lagi.",
      });

      return false;
    } finally {
      setIsRefreshingHistory(false);
    }
  }

  async function applyCompletedUpload(
    fallbackEntry: ArchiveEntry,
    successMessage: string,
  ): Promise<void> {
    if (!onRefreshHistory || !(await refreshHistory())) {
      setEntries((current) => prependArchiveEntry(current, fallbackEntry));
    }

    setSelectedFile(null);
    setFileError(null);
    setPendingUpload(null);
    setFeedback({ tone: "success", message: successMessage });
  }

  async function handleMutationResult(
    mutation: ArchiveMutation,
    fallbackEntry: ArchiveEntry,
    pendingDetails: Omit<PendingArchiveUpload, "message">,
    successMessage: string,
  ): Promise<void> {
    if (mutation.status === "completed") {
      await applyCompletedUpload({ ...fallbackEntry, id: mutation.archiveId }, successMessage);

      return;
    }

    if (mutation.status === "pending") {
      setPendingUpload({
        ...pendingDetails,
        requestId: mutation.requestId,
        message: "Unggahan sedang diproses dan menunggu konfirmasi penyimpanan.",
      });
      setSelectedFile(null);
      setFileError(null);
      setFeedback(null);

      return;
    }

    setPendingUpload(null);
    setFeedback({
      tone: "error",
      message: mutation.message || ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
    });
  }

  async function executeUpload(
    uploadArchive: NonNullable<ClassArchiveScreenProps["onUpload"]>,
    kind: ArchiveKind,
    file: File,
  ): Promise<void> {
    const requestId = resolveUploadRequestId(uncertainUpload.current, classItem.id, kind, file);
    const previewEntry = createLocalPreviewEntry(classItem.id, kind, file, requestId);

    setIsUploading(true);
    setFeedback(null);
    setPendingUpload(null);

    try {
      const result: Result<ArchiveMutation> = await uploadArchive({
        classId: classItem.id,
        kind,
        requestId,
        file,
      });

      if (!result.ok) {
        uncertainUpload.current =
          result.error.code === "UPLOAD_RESULT_UNKNOWN"
            ? { classId: classItem.id, kind, file, requestId }
            : null;
        setFeedback({ tone: "error", message: result.error.message });

        return;
      }

      uncertainUpload.current = null;

      const pendingDetails = {
        requestId,
        kind,
        fileName: previewEntry.fileName,
        fileSize: previewEntry.fileSize,
        fileType: previewEntry.fileType,
      };

      await handleMutationResult(
        result.data,
        previewEntry,
        pendingDetails,
        `Dokumen ${kind.toUpperCase()} berhasil diunggah ke kelas ini.`,
      );
    } catch {
      uncertainUpload.current = { classId: classItem.id, kind, file, requestId };
      setFeedback({ tone: "error", message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE });
    } finally {
      setIsUploading(false);
    }
  }

  async function submitUpload(): Promise<void> {
    if (isBusy) return;

    if (!onUpload) {
      setFeedback({ tone: "error", message: "Unggah dokumen belum tersedia." });

      return;
    }

    if (!selectedKind) {
      setFeedback({ tone: "error", message: "Pilih jenis dokumen DHK atau DHUN." });

      return;
    }

    if (!selectedFile) {
      setFeedback({ tone: "error", message: "Pilih berkas dokumen arsip terlebih dahulu." });

      return;
    }

    const validationError = validateSelectedArchiveFile(selectedFile);

    if (validationError) {
      setFileError(validationError);

      return;
    }

    await executeUpload(onUpload, selectedKind, selectedFile);
  }

  async function checkPendingOperation(): Promise<void> {
    if (!pendingUpload || !onCheckOperation || isCheckingOperation) return;

    setIsCheckingOperation(true);
    setFeedback(null);

    try {
      const result = await onCheckOperation(pendingUpload.requestId);

      if (!result.ok) {
        setFeedback({ tone: "error", message: result.error.message });

        return;
      }

      if (result.data.status === "pending") {
        setPendingUpload({
          ...pendingUpload,
          requestId: result.data.requestId,
          message:
            "Unggahan masih dalam proses verifikasi penyimpanan. Periksa kembali beberapa saat lagi.",
        });

        return;
      }

      const archiveId =
        result.data.status === "completed" ? result.data.archiveId : pendingUpload.requestId;

      await handleMutationResult(
        result.data,
        buildPendingArchiveEntry(classItem.id, pendingUpload, archiveId),
        pendingUpload,
        `Dokumen ${pendingUpload.kind.toUpperCase()} berhasil dikonfirmasi tersimpan.`,
      );
    } catch {
      setFeedback({ tone: "error", message: ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE });
    } finally {
      setIsCheckingOperation(false);
    }
  }

  return {
    classEntries,
    visibleEntries,
    summary,
    hasLoadedHistory,
    historyError,
    kindFilter,
    selectedKind,
    selectedFile,
    fileError,
    isUploading,
    isCheckingOperation,
    isRefreshingHistory,
    pendingUpload,
    feedback,
    setKindFilter,
    selectKind,
    selectFile,
    submitUpload,
    checkPendingOperation,
    refreshHistory,
  };
}
