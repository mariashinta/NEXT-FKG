"use client";

import { useRef } from "react";
import { classSecondaryButton } from "../../class-patterns";
import { ArchivePdfPreview } from "./archive-pdf-preview";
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
        className="flex min-h-64 items-center justify-center rounded-lg border border-line bg-[#f7fafc] p-6 text-[11px] font-medium text-muted"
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
        className="flex flex-wrap items-center justify-between gap-3 rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] text-danger"
        role="alert"
      >
        <p className="min-w-0 flex-1 font-medium">{preview.error.message}</p>
        {canRetry ? (
          <button
            className="inline-flex min-h-9 items-center rounded-lg border border-danger/25 bg-white px-3 font-bold text-danger transition hover:bg-danger-soft"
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
      <ArchivePdfPreview
        label={`Pratinjau PDF ${preview.entry.fileName}`}
        src={preview.content.url}
      />
    );
  }

  return (
    <div className="flex max-h-[65vh] justify-center overflow-auto rounded-lg border border-line bg-[#f7fafc] p-4">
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
      className="fixed inset-0 m-auto w-[min(94vw,56rem)] rounded-card border border-line bg-surface p-0 shadow-2xl backdrop:bg-[#0f2537]/50"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      ref={dialogRef}
    >
      <div className="space-y-4 p-5 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-blue">
              Arsip digital
            </p>
            <h2
              className="mt-1 break-words font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
              id="archive-preview-title"
            >
              Pratinjau {formatArchiveKindLabel(entry.kind)} · {className}
            </h2>
            <p className="mt-1 break-all text-[10px] text-muted">
              {entry.fileName} · {formatArchiveTimestamp(entry.createdAt)} ·{" "}
              {formatArchiveFileSize(entry.fileSize)}
            </p>
          </div>
          <button
            aria-label="Tutup pratinjau"
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-line text-base font-semibold text-muted transition hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </header>

        <PreviewViewport onRetry={onRetry} preview={preview} />

        <footer className="flex justify-end border-t border-line pt-4">
          <button className={classSecondaryButton} onClick={onClose} type="button">
            Tutup
          </button>
        </footer>
      </div>
    </dialog>
  );
}
