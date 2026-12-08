"use client";

import { useRef } from "react";
import type { ArchiveEntry } from "@/modules/archive/client";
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
      className="fixed inset-0 m-auto w-[min(92vw,32rem)] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-950/40"
      onCancel={(event) => {
        event.preventDefault();

        if (!isDeleting) onCancel();
      }}
      ref={dialogRef}
    >
      <div className="space-y-5 p-6">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-700">
            Arsip digital
          </p>
          <h2 className="text-lg font-bold text-slate-950" id="archive-delete-title">
            Hapus dokumen dari riwayat?
          </h2>
          <p className="break-words text-sm leading-6 text-slate-600">
            Berkas <strong className="font-semibold text-slate-900">{entry.fileName}</strong> akan
            dihapus dari penyimpanan dan riwayat kelas.
          </p>
          <dl className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <div>
                <dt className="inline font-semibold text-slate-900">Jenis:</dt>{" "}
                <dd className="inline">{formatArchiveKindLabel(entry.kind)}</dd>
              </div>
              <div>
                <dt className="inline font-semibold text-slate-900">Diunggah:</dt>{" "}
                <dd className="inline">{formatArchiveTimestamp(entry.createdAt)}</dd>
              </div>
              <div>
                <dt className="inline font-semibold text-slate-900">Ukuran:</dt>{" "}
                <dd className="inline">{formatArchiveFileSize(entry.fileSize)}</dd>
              </div>
            </div>
          </dl>
        </div>

        <footer className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isDeleting}
            onClick={onCancel}
            type="button"
          >
            Batal
          </button>
          <button
            className="min-h-11 rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isDeleting}
            onClick={onConfirm}
            type="button"
          >
            {isDeleting ? "Menghapus..." : "Hapus dokumen"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
