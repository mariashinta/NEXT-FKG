"use client";

import { useRef, useState } from "react";
import {
  ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
  type ArchiveEntry,
  type ArchiveKind,
  type ArchiveMutation,
  type UUID,
} from "@/modules/archive/client";
import type { Result } from "@/modules/shared";
import {
  buildPendingArchiveEntry,
  createLocalPreviewEntry,
  resolveUploadRequestId,
  validateSelectedArchiveFile,
  type UncertainArchiveUpload,
} from "./class-archive-helpers";
import type {
  ArchiveFeedback,
  ClassArchiveUploadInput,
  PendingArchiveUpload,
} from "./class-archive-types";

type UseClassArchiveUploadOptions = {
  classId: UUID;
  onUpload?: (input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>;
  onCheckOperation?: (requestId: UUID) => Promise<Result<ArchiveMutation>>;
  onCommitUploaded: (fallbackEntry: ArchiveEntry) => Promise<void>;
  onSuccess?: () => void;
};

export function useClassArchiveUpload({
  classId,
  onUpload,
  onCheckOperation,
  onCommitUploaded,
  onSuccess,
}: UseClassArchiveUploadOptions) {
  const [selectedKind, setSelectedKind] = useState<ArchiveKind | "">("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isCheckingOperation, setIsCheckingOperation] = useState(false);
  const [pendingUpload, setPendingUpload] = useState<PendingArchiveUpload | null>(null);
  const [feedback, setFeedback] = useState<ArchiveFeedback | null>(null);
  const uncertainUpload = useRef<UncertainArchiveUpload | null>(null);

  const isBusy = isUploading || isCheckingOperation;

  function selectKind(kind: ArchiveKind | ""): void {
    if (isBusy) return;

    setSelectedKind(kind);
    setFeedback(null);
  }

  function clearFeedback(): void {
    setFeedback(null);
  }

  function selectFile(file: File | null): void {
    if (isBusy) return;

    setSelectedFile(file);
    setFeedback(null);
    setFileError(file ? validateSelectedArchiveFile(file) : null);
  }

  async function applyCompletedUpload(
    fallbackEntry: ArchiveEntry,
    successMessage: string,
  ): Promise<void> {
    await onCommitUploaded(fallbackEntry);
    setSelectedFile(null);
    setFileError(null);
    setPendingUpload(null);
    setFeedback({ tone: "success", message: successMessage });
    onSuccess?.();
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
    uploadArchive: NonNullable<UseClassArchiveUploadOptions["onUpload"]>,
    kind: ArchiveKind,
    file: File,
  ): Promise<void> {
    const requestId = resolveUploadRequestId(uncertainUpload.current, classId, kind, file);
    const previewEntry = createLocalPreviewEntry(classId, kind, file, requestId);

    setIsUploading(true);
    setFeedback(null);
    setPendingUpload(null);

    try {
      const result: Result<ArchiveMutation> = await uploadArchive({
        classId,
        kind,
        requestId,
        file,
      });

      if (!result.ok) {
        uncertainUpload.current =
          result.error.code === "UPLOAD_RESULT_UNKNOWN" ? { classId, kind, file, requestId } : null;
        setFeedback({ tone: "error", message: result.error.message });

        return;
      }

      uncertainUpload.current = null;

      await handleMutationResult(
        result.data,
        previewEntry,
        {
          requestId,
          kind,
          fileName: previewEntry.fileName,
          fileSize: previewEntry.fileSize,
          fileType: previewEntry.fileType,
        },
        `Dokumen ${kind.toUpperCase()} berhasil diunggah ke kelas ini.`,
      );
    } catch {
      uncertainUpload.current = { classId, kind, file, requestId };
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
        buildPendingArchiveEntry(classId, pendingUpload, archiveId),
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
    selectedKind,
    selectedFile,
    fileError,
    isUploading,
    isCheckingOperation,
    pendingUpload,
    feedback,
    selectKind,
    clearFeedback,
    selectFile,
    submitUpload,
    checkPendingOperation,
  };
}
