"use client";

import { useRef } from "react";
import type { ArchiveEntry } from "@/modules/archive/client";
import { classSecondaryButton } from "../../class-patterns";
import {
  formatArchiveFileSize,
  formatArchiveKindLabel,
  formatArchiveTimestamp,
} from "./class-archive-helpers";
import { useModalDialog } from "./use-modal-dialog";

type ClassArchiveDeleteDialogProps = {
  entry: ArchiveEntry;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

const deleteButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-danger bg-danger px-[13px] text-sm font-bold text-white transition hover:bg-[#a92f30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-wait disabled:opacity-60";

export function ClassArchiveDeleteDialog({
  entry,
  isDeleting,
  onCancel,
  onConfirm,
}: ClassArchiveDeleteDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useModalDialog(dialogRef);

  return (
    <dialog
      aria-labelledby="archive-delete-title"
      aria-modal="true"
      className="fixed inset-0 m-auto w-[min(92vw,32rem)] rounded-card border border-line bg-surface p-0 shadow-2xl backdrop:bg-[#0f2537]/50"
      onCancel={(event) => {
        event.preventDefault();

        if (!isDeleting) onCancel();
      }}
      ref={dialogRef}
    >
      <div className="space-y-5 p-5 sm:p-6">
        <div className="space-y-2">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-danger">
            Arsip digital
          </p>
          <h2
            className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
            id="archive-delete-title"
          >
            Hapus dokumen dari riwayat?
          </h2>
          <p className="break-words text-[11px] leading-5 text-muted">
            Berkas <strong className="font-semibold text-ink">{entry.fileName}</strong> akan dihapus
            dari penyimpanan dan riwayat kelas.
          </p>
          <dl className="rounded-lg border border-line bg-[#f7fafc] px-[13px] py-[11px] text-[10px] text-muted">
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <div>
                <dt className="inline font-bold text-ink">Jenis:</dt>{" "}
                <dd className="inline">{formatArchiveKindLabel(entry.kind)}</dd>
              </div>
              <div>
                <dt className="inline font-bold text-ink">Diunggah:</dt>{" "}
                <dd className="inline">{formatArchiveTimestamp(entry.createdAt)}</dd>
              </div>
              <div>
                <dt className="inline font-bold text-ink">Ukuran:</dt>{" "}
                <dd className="inline">{formatArchiveFileSize(entry.fileSize)}</dd>
              </div>
            </div>
          </dl>
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <button
            className={classSecondaryButton}
            disabled={isDeleting}
            onClick={onCancel}
            type="button"
          >
            Batal
          </button>
          <button className={deleteButton} disabled={isDeleting} onClick={onConfirm} type="button">
            {isDeleting ? "Menghapus..." : "Hapus dokumen"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
