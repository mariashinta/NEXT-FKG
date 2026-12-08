"use client";

import { useState, type ChangeEvent, type DragEvent } from "react";
import type { ArchiveKind } from "@/modules/archive";
import { ARCHIVE_FORMAT_AND_SIZE_GUIDE } from "@/modules/archive/client";
import { formatArchiveFileSize } from "./class-archive-helpers";
import type { ArchiveFeedback, PendingArchiveUpload } from "./class-archive-types";

type ClassArchiveUploadPanelProps = {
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
      <label className="text-sm font-semibold text-slate-800" htmlFor="archive-document-kind">
        Jenis dokumen
      </label>
      <select
        className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100"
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
      <p className="text-xs leading-5 text-slate-500">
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
      className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
        isDragging ? "border-teal-700 bg-teal-50" : "border-slate-300 bg-slate-50"
      }`}
      onDragEnter={() => setIsDragging(true)}
      onDragLeave={() => setIsDragging(false)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
    >
      <input
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        aria-label="Berkas dokumen arsip"
        className="sr-only"
        disabled={disabled}
        id="archive-upload-file"
        onChange={handleFileChange}
        type="file"
      />
      <p className="text-sm font-semibold text-slate-800">Seret berkas ke sini atau pilih berkas</p>
      <p className="mt-1 text-xs text-slate-600">PDF, JPG, JPEG, PNG · maksimal 5 MB</p>
      <label
        className="mt-3 inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-teal-800"
        htmlFor="archive-upload-file"
      >
        Pilih berkas
      </label>
      {selectedFile ? (
        <p className="mt-3 break-all text-sm font-medium text-slate-800">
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
  feedback,
  canCheckOperation,
  onCheckOperation,
}: {
  errorMessage: string | null;
  isUploading: boolean;
  isCheckingOperation: boolean;
  pendingUpload: PendingArchiveUpload | null;
  feedback: ArchiveFeedback | null;
  canCheckOperation: boolean;
  onCheckOperation: () => Promise<void>;
}): React.JSX.Element {
  return (
    <>
      {errorMessage ? (
        <div
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          role="alert"
        >
          {errorMessage}
        </div>
      ) : null}

      {isUploading ? (
        <p
          className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900"
          role="status"
        >
          Mengunggah dokumen...
        </p>
      ) : null}

      {pendingUpload ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          role="status"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-semibold">{pendingUpload.message}</p>
            <p className="break-all text-xs text-amber-900">
              {pendingUpload.fileName} · ID operasi: {pendingUpload.requestId}
            </p>
          </div>
          {canCheckOperation ? (
            <button
              className="min-h-10 rounded-xl border border-amber-300 bg-white px-4 text-sm font-semibold text-amber-950 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isCheckingOperation}
              onClick={() => void onCheckOperation()}
              type="button"
            >
              {isCheckingOperation ? "Memeriksa status..." : "Periksa status unggahan"}
            </button>
          ) : null}
        </div>
      ) : null}

      {feedback?.tone === "success" ? (
        <p
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
          role="status"
        >
          {feedback.message}
        </p>
      ) : null}
    </>
  );
}

export function ClassArchiveUploadPanel({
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
}: ClassArchiveUploadPanelProps): React.JSX.Element {
  const isBusy = isUploading || isCheckingOperation;
  const errorMessage = fileError ?? (feedback?.tone === "error" ? feedback.message : null);
  const canSubmit = selectedFile !== null && fileError === null && !isBusy;

  return (
    <section
      aria-labelledby="class-archive-upload-heading"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-slate-950" id="class-archive-upload-heading">
            Unggah dokumen
          </h2>
          <p className="mt-1 text-sm text-slate-600">{ARCHIVE_FORMAT_AND_SIZE_GUIDE}</p>
        </div>
        <p className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
          Kelas sasaran: {className}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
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
        feedback={feedback}
        isCheckingOperation={isCheckingOperation}
        isUploading={isUploading}
        onCheckOperation={onCheckOperation}
        pendingUpload={pendingUpload}
      />

      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-800 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          disabled={!canSubmit}
          onClick={() => void onSubmitUpload()}
          type="button"
        >
          {isUploading ? "Mengunggah..." : "Unggah dokumen"}
        </button>
      </div>
    </section>
  );
}
