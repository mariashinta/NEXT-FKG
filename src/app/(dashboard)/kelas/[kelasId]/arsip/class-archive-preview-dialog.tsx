"use client";

import { useRef } from "react";
import {
  formatArchiveFileSize,
  formatArchiveKindLabel,
  formatArchiveTimestamp,
} from "./class-archive-helpers";
import type { ArchivePreviewState } from "./use-class-archive-preview";
import { useModalDialog } from "./use-modal-dialog";

type ClassArchivePreviewDialogProps = {
  className: string;
  preview: ArchivePreviewState;
  onRetry: () => void;
  onClose: () => void;
};

const nonRetryablePreviewCodes = new Set([
  "NOT_FOUND",
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "FORBIDDEN",
]);

function PreviewViewport({
  preview,
  onRetry,
}: {
  preview: ArchivePreviewState;
  onRetry: () => void;
}): React.JSX.Element | null {
  if (preview.isLoading) {
    return (
      <div
        className="flex min-h-64 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm font-medium text-slate-700"
        role="status"
      >
        Memuat pratinjau dokumen...
      </div>
    );
  }

  if (preview.error) {
    const canRetry = !nonRetryablePreviewCodes.has(preview.error.code);

    return (
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900"
        role="alert"
      >
        <p className="min-w-0 flex-1 font-medium">{preview.error.message}</p>
        {canRetry ? (
          <button
            className="min-h-10 rounded-xl border border-rose-300 bg-white px-4 text-sm font-semibold text-rose-900 transition hover:bg-rose-100"
            onClick={onRetry}
            type="button"
          >
            Coba lagi
          </button>
        ) : null}
      </div>
    );
  }

  if (!preview.content) return null;

  if (preview.content.contentType === "application/pdf") {
    return (
      <iframe
        className="h-[65vh] w-full rounded-xl border border-slate-200 bg-white"
        src={preview.content.url}
        title={`Pratinjau PDF ${preview.entry.fileName}`}
      />
    );
  }

  return (
    <div className="flex max-h-[65vh] justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
      <img
        alt={`Pratinjau gambar ${preview.entry.fileName}`}
        className="max-h-[60vh] max-w-full rounded-lg object-contain"
        src={preview.content.url}
      />
    </div>
  );
}

export function ClassArchivePreviewDialog({
  className,
  preview,
  onRetry,
  onClose,
}: ClassArchivePreviewDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useModalDialog(dialogRef);

  const { entry } = preview;

  return (
    <dialog
      aria-labelledby="archive-preview-title"
      aria-modal="true"
      className="fixed inset-0 m-auto w-[min(94vw,56rem)] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-950/40"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      ref={dialogRef}
    >
      <div className="space-y-4 p-5 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
              Arsip digital
            </p>
            <h2
              className="mt-1 break-words text-lg font-bold text-slate-950"
              id="archive-preview-title"
            >
              Pratinjau {formatArchiveKindLabel(entry.kind)} · {className}
            </h2>
            <p className="mt-1 break-all text-xs text-slate-600">
              {entry.fileName} · {formatArchiveTimestamp(entry.createdAt)} ·{" "}
              {formatArchiveFileSize(entry.fileSize)}
            </p>
          </div>
          <button
            aria-label="Tutup pratinjau"
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-slate-200 text-base font-semibold text-slate-600 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </header>

        <PreviewViewport onRetry={onRetry} preview={preview} />

        <footer className="flex justify-end border-t border-slate-100 pt-4">
          <button
            className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            Tutup
          </button>
        </footer>
      </div>
    </dialog>
  );
}
