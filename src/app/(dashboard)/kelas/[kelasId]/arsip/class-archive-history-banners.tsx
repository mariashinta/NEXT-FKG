"use client";

import type { ArchiveEntry, UUID } from "@/modules/archive/client";
import { classDangerSmallButton, classSmallButton } from "../../class-patterns";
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
            className="flex flex-wrap items-center justify-between gap-3 rounded-[9px] border border-warn/25 bg-warn-soft px-[13px] py-[11px] text-[10px] text-[#815a20]"
            key={pending.requestId}
            role="status"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-bold">{pending.message}</p>
              <p className="break-all text-[9px]">
                {pending.fileName} · ID operasi: {pending.requestId}
              </p>
            </div>
            {canCheckOperation && onCheckPendingDelete ? (
              <button
                className={classSmallButton}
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
          ? "rounded-[9px] border border-ok/25 bg-ok-soft px-[13px] py-[11px] text-[10px] font-medium text-ok"
          : "rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium text-danger"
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
    <td className="px-3 py-3 text-right">
      <div className="flex flex-wrap justify-end gap-1.5">
        {onPreviewEntry ? (
          <button
            aria-label={`Pratinjau ${entry.fileName}`}
            className={classSmallButton}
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
            className={classDangerSmallButton}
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
