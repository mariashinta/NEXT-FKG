"use client";

import type { ArchiveEntry, UUID } from "@/modules/archive/client";
import type { ArchiveFeedback, PendingArchiveDelete } from "./class-archive-types";

export function PendingDeleteBanners({
  pendingDeletes,
  checkingDeleteRequestId,
  canCheckOperation,
  onCheckPendingDelete,
}: {
  pendingDeletes: PendingArchiveDelete[];
  checkingDeleteRequestId: UUID | null;
  canCheckOperation: boolean;
  onCheckPendingDelete?: (requestId: UUID) => Promise<void>;
}): React.JSX.Element | null {
  if (pendingDeletes.length === 0) return null;

  return (
    <div className="space-y-3">
      {pendingDeletes.map((pending) => {
        const isCheckingThis = checkingDeleteRequestId === pending.requestId;

        return (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
            key={pending.requestId}
            role="status"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-semibold">{pending.message}</p>
              <p className="break-all text-xs text-amber-900">
                {pending.fileName} · ID operasi: {pending.requestId}
              </p>
            </div>
            {canCheckOperation && onCheckPendingDelete ? (
              <button
                className="min-h-10 rounded-xl border border-amber-300 bg-white px-4 text-sm font-semibold text-amber-950 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={checkingDeleteRequestId !== null}
                onClick={() => void onCheckPendingDelete(pending.requestId)}
                type="button"
              >
                {isCheckingThis ? "Memeriksa status..." : "Periksa status penghapusan"}
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function DeleteFeedbackBanner({
  feedback,
}: {
  feedback: ArchiveFeedback | null;
}): React.JSX.Element | null {
  if (!feedback) return null;

  return (
    <p
      className={
        feedback.tone === "success"
          ? "rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
          : "rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
      }
      role={feedback.tone === "success" ? "status" : "alert"}
    >
      {feedback.message}
    </p>
  );
}

export function HistoryRowActions({
  entry,
  disabled,
  onPreviewEntry,
  onRequestDeleteEntry,
}: {
  entry: ArchiveEntry;
  disabled: boolean;
  onPreviewEntry?: (entry: ArchiveEntry) => void;
  onRequestDeleteEntry?: (entry: ArchiveEntry) => void;
}): React.JSX.Element {
  return (
    <td className="px-4 py-3 text-right">
      <div className="flex flex-wrap justify-end gap-2">
        {onPreviewEntry ? (
          <button
            aria-label={`Pratinjau ${entry.fileName}`}
            className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={disabled}
            onClick={() => onPreviewEntry(entry)}
            type="button"
          >
            Pratinjau
          </button>
        ) : null}
        {onRequestDeleteEntry ? (
          <button
            aria-label={`Hapus ${entry.fileName}`}
            className="min-h-9 rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={disabled}
            onClick={() => onRequestDeleteEntry(entry)}
            type="button"
          >
            Hapus
          </button>
        ) : null}
      </div>
    </td>
  );
}
