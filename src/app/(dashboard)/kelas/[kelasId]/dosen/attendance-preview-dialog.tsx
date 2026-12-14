"use client";

import { useRef } from "react";
import { AuthorizedPdfPreview } from "@/components/authorized-pdf-preview";
import type { AttendanceScan } from "@/modules/attendance";
import { classSecondaryButton } from "../../class-patterns";
import { previewScanUrl } from "./attendance-types";
import { useAttendanceDialog } from "./attendance-use-modal-dialog";

function ScanPreviewContent({
  classId,
  scan,
}: {
  classId: string;
  scan: AttendanceScan;
}): React.JSX.Element {
  const src = previewScanUrl(classId, scan.id);

  if (scan.fileType === "application/pdf") {
    return <AuthorizedPdfPreview label={`Pratinjau PDF ${scan.fileName}`} src={src} />;
  }

  return (
    <div className="flex max-h-[70vh] justify-center overflow-auto rounded-lg border border-line bg-[#f7fafc] p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt={`Pratinjau ${scan.fileName}`}
        className="max-h-[65vh] max-w-full rounded-lg object-contain"
        src={src}
      />
    </div>
  );
}

export function AttendancePreviewDialog({
  classId,
  scan,
  onClose,
}: {
  classId: string;
  scan: AttendanceScan;
  onClose: () => void;
}): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useAttendanceDialog(dialogRef);

  return (
    <dialog
      aria-labelledby="attendance-preview-title"
      aria-modal="true"
      className="fixed inset-0 m-auto w-[min(94vw,58rem)] rounded-card border border-line bg-surface p-0 shadow-2xl backdrop:bg-[#0f2537]/50"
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
              Daftar hadir dosen
            </p>
            <h2
              className="mt-1 break-words font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
              id="attendance-preview-title"
            >
              Pratinjau {scan.fileName}
            </h2>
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

        <ScanPreviewContent classId={classId} scan={scan} />

        <footer className="flex justify-end border-t border-line pt-4">
          <button className={classSecondaryButton} onClick={onClose} type="button">
            Tutup
          </button>
        </footer>
      </div>
    </dialog>
  );
}
