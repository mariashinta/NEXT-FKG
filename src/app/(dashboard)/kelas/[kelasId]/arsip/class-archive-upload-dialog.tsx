"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import type { ArchiveKind } from "@/modules/archive";
import { ARCHIVE_FORMAT_AND_SIZE_GUIDE } from "@/modules/archive/client";
import {
  classControl,
  classFieldLabel,
  classPrimaryButton,
  classSecondaryButton,
} from "../../class-patterns";
import { formatArchiveFileSize } from "./class-archive-helpers";
import type { ArchiveFeedback, PendingArchiveUpload } from "./class-archive-types";
import { useModalDialog } from "./use-modal-dialog";

type ClassArchiveUploadDialogProps = {
  className: string;
  selectedKind: ArchiveKind | "";
  selectedFile: File | null;
  fileError: string | null;
  isUploading: boolean;
  isCheckingOperation: boolean;
  pendingUpload: PendingArchiveUpload | null;
  feedback: ArchiveFeedback | null;
  canCheckOperation: boolean;
  onSelectKind: (kind: ArchiveKind | "") => void;
  onSelectFile: (file: File | null) => void;
  onSubmitUpload: () => Promise<void>;
  onCheckOperation: () => Promise<void>;
  onClose: () => void;
};

function ArchiveKindField({
  disabled,
  selectedKind,
  onSelectKind,
}: {
  disabled: boolean;
  selectedKind: ArchiveKind | "";
  onSelectKind: (kind: ArchiveKind | "") => void;
}): React.JSX.Element {
  return (
    <div className="grid content-start gap-2">
      <label className={classFieldLabel} htmlFor="archive-document-kind">
        Jenis dokumen
      </label>
      <select
        className={`${classControl} w-full min-w-0 disabled:cursor-not-allowed disabled:bg-[#f0f3f6]`}
        disabled={disabled}
        id="archive-document-kind"
        onChange={(event) => {
          const value = event.currentTarget.value;
          onSelectKind(value === "dhk" || value === "dhun" ? value : "");
        }}
        value={selectedKind}
      >
        <option value="">Pilih jenis dokumen</option>
        <option value="dhk">DHK · Daftar Hadir Kuliah</option>
        <option value="dhun">DHUN · Daftar Hadir Ujian dan Nilai</option>
      </select>
      <p className="text-[10px] leading-4 text-muted">
        Unggahan baru ditambahkan sebagai riwayat kelas tanpa menghapus berkas terdahulu.
      </p>
    </div>
  );
}

function ArchiveFileDropzone({
  disabled,
  selectedFile,
  onSelectFile,
}: {
  disabled: boolean;
  selectedFile: File | null;
  onSelectFile: (file: File | null) => void;
}): React.JSX.Element {
  const [isDragging, setIsDragging] = useState(false);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
    onSelectFile(event.currentTarget.files?.item(0) ?? null);
    event.currentTarget.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setIsDragging(false);
    onSelectFile(event.dataTransfer.files.item(0));
  }

  return (
    <div
      className={`rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
        isDragging ? "border-blue bg-blue-pale" : "border-[#dce4eb] bg-[#f7fafc]"
      }`}
      onDragEnter={() => setIsDragging(true)}
      onDragLeave={() => setIsDragging(false)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
    >
      <input
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        aria-label="Berkas dokumen arsip"
        className="peer sr-only"
        disabled={disabled}
        id="archive-upload-file"
        onChange={handleFileChange}
        type="file"
      />
      <p className="text-[11px] font-bold text-ink">Pilih PDF atau gambar</p>
      <p className="mt-1 text-[10px] text-muted">PDF, JPG/JPEG, PNG · maksimal 5 MB per berkas</p>
      <label
        className="mt-3 inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-line bg-white px-4 text-[11px] font-bold text-navy transition hover:bg-[#f7fafc] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue"
        htmlFor="archive-upload-file"
      >
        Pilih berkas
      </label>
      {selectedFile ? (
        <p className="mt-3 break-all text-[11px] font-semibold text-ink">
          {selectedFile.name} ({formatArchiveFileSize(selectedFile.size)})
        </p>
      ) : null}
    </div>
  );
}

function ArchiveUploadFeedbackBanners({
  errorMessage,
  isUploading,
  isCheckingOperation,
  pendingUpload,
  canCheckOperation,
  onCheckOperation,
}: {
  errorMessage: string | null;
  isUploading: boolean;
  isCheckingOperation: boolean;
  pendingUpload: PendingArchiveUpload | null;
  canCheckOperation: boolean;
  onCheckOperation: () => Promise<void>;
}): React.JSX.Element {
  return (
    <>
      {errorMessage ? (
        <div
          className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium text-danger"
          role="alert"
        >
          {errorMessage}
        </div>
      ) : null}

      {isUploading ? (
        <p
          className="rounded-[9px] border border-[#d9e8f2] bg-[#f3f9fc] px-[13px] py-[11px] text-[10px] font-medium text-[#315c78]"
          role="status"
        >
          Mengunggah dokumen...
        </p>
      ) : null}

      {pendingUpload ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-[9px] border border-warn/25 bg-warn-soft px-[13px] py-[11px] text-[10px] text-[#815a20]"
          role="status"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-bold">{pendingUpload.message}</p>
            <p className="break-all text-[9px]">
              {pendingUpload.fileName} · ID operasi: {pendingUpload.requestId}
            </p>
          </div>
          {canCheckOperation ? (
            <button
              className={classSecondaryButton}
              disabled={isCheckingOperation}
              onClick={() => void onCheckOperation()}
              type="button"
            >
              {isCheckingOperation ? "Memeriksa status..." : "Periksa status unggahan"}
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export function ClassArchiveUploadDialog({
  className,
  selectedKind,
  selectedFile,
  fileError,
  isUploading,
  isCheckingOperation,
  pendingUpload,
  feedback,
  canCheckOperation,
  onSelectKind,
  onSelectFile,
  onSubmitUpload,
  onCheckOperation,
  onClose,
}: ClassArchiveUploadDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isBusy = isUploading || isCheckingOperation;
  const errorMessage = fileError ?? (feedback?.tone === "error" ? feedback.message : null);
  const canSubmit = selectedFile !== null && fileError === null && !isBusy;

  useModalDialog(dialogRef);

  useEffect(() => {
    if (feedback?.tone === "success") onClose();
  }, [feedback, onClose]);

  return (
    <dialog
      aria-labelledby="class-archive-upload-heading"
      aria-modal="true"
      className="fixed inset-0 m-auto w-[min(92vw,42rem)] rounded-card border border-line bg-surface p-0 shadow-2xl backdrop:bg-[#0f2537]/50"
      onCancel={(event) => {
        event.preventDefault();

        if (!isBusy) onClose();
      }}
      ref={dialogRef}
    >
      <div className="space-y-4 p-5 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-blue">
              Arsip kelas
            </p>
            <h2
              className="mt-1 font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
              id="class-archive-upload-heading"
            >
              Unggah dokumen
            </h2>
            <p className="mt-1 text-[10px] leading-4 text-muted">
              {className} · {ARCHIVE_FORMAT_AND_SIZE_GUIDE}
            </p>
          </div>
          <button
            aria-label="Tutup dialog"
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-line text-base font-semibold text-muted transition hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isBusy}
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </header>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
          <ArchiveKindField
            disabled={isBusy}
            onSelectKind={onSelectKind}
            selectedKind={selectedKind}
          />
          <ArchiveFileDropzone
            disabled={isBusy}
            onSelectFile={onSelectFile}
            selectedFile={selectedFile}
          />
        </div>

        <ArchiveUploadFeedbackBanners
          canCheckOperation={canCheckOperation}
          errorMessage={errorMessage}
          isCheckingOperation={isCheckingOperation}
          isUploading={isUploading}
          onCheckOperation={onCheckOperation}
          pendingUpload={pendingUpload}
        />

        <footer className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <button
            className={classSecondaryButton}
            disabled={isBusy}
            onClick={onClose}
            type="button"
          >
            Batal
          </button>
          <button
            className={classPrimaryButton}
            disabled={!canSubmit}
            onClick={() => void onSubmitUpload()}
            type="button"
          >
            {isUploading ? "Menyimpan..." : "Simpan dokumen"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
