"use client";

import { useEffect, useRef, useState } from "react";
import type { ActiveRoster, RosterMember, UUID } from "@/modules/classes";
import type { Result } from "@/modules/shared";
import { classFormActions, classSecondaryButton } from "../../class-patterns";

type StudentRemovalDialogProps = {
  onClose: () => void;
  onRemove: (studentId: UUID) => Promise<Result<ActiveRoster>>;
  onRemoved: (roster: ActiveRoster) => void;
  student: RosterMember;
};

function useDialog(dialogRef: { current: HTMLDialogElement | null }): void {
  useEffect(() => {
    const dialog = dialogRef.current;
    const restoreFocusTo = document.activeElement;

    if (!dialog) return;

    dialog.showModal?.();
    dialog.setAttribute("open", "");

    return () => {
      if (dialog.open) dialog.close?.();
      dialog.removeAttribute("open");

      if (restoreFocusTo instanceof HTMLElement) restoreFocusTo.focus();
    };
  }, [dialogRef]);
}

export function StudentRemovalDialog({
  onClose,
  onRemove,
  onRemoved,
  student,
}: StudentRemovalDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useDialog(dialogRef);

  async function confirmRemoval(): Promise<void> {
    setIsSaving(true);
    setError(null);

    let result: Result<ActiveRoster>;

    try {
      result = await onRemove(student.studentId);
    } catch {
      setIsSaving(false);
      setError("Peserta kelas belum dapat dihapus. Coba lagi.");

      return;
    }

    setIsSaving(false);

    if (!result.ok) {
      setError(result.error.message);

      return;
    }

    onRemoved(result.data);
  }

  return (
    <dialog
      aria-labelledby="remove-student-title"
      aria-modal="true"
      className="fixed inset-0 m-auto w-[min(92vw,32rem)] rounded-card border border-line bg-surface p-0 shadow-2xl backdrop:bg-navy-deep/45"
      onCancel={(event) => {
        event.preventDefault();

        if (!isSaving) onClose();
      }}
      ref={dialogRef}
    >
      <div className="space-y-[13px] p-[21px]">
        <header>
          <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-blue">
            Peserta kelas
          </p>
          <h2
            className="mt-1.5 font-heading text-[18px] font-extrabold tracking-[-0.4px] text-ink"
            id="remove-student-title"
          >
            Hapus peserta dari kelas
          </h2>
        </header>
        <p className="text-[11px] leading-5 text-muted">
          Hapus <b className="text-ink">{student.name}</b> (
          <span className="tabular-nums">{student.nim}</span>) dari kelas ini? Riwayat nilai tetap
          tersimpan. Dokumen yang dibuat ulang mengikuti daftar peserta terbaru.
        </p>
        {error ? (
          <p
            className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium leading-[1.5] text-danger"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        <footer className={classFormActions}>
          <button
            className={classSecondaryButton}
            disabled={isSaving}
            onClick={onClose}
            type="button"
          >
            Batal
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-danger bg-danger px-[13px] text-sm font-bold text-white transition hover:bg-[#a53f48] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:cursor-wait disabled:opacity-60"
            disabled={isSaving}
            onClick={() => void confirmRemoval()}
            type="button"
          >
            {isSaving ? "Menghapus..." : "Hapus dari kelas"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
