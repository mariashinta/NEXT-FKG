"use client";

import { useEffect, useRef, useState } from "react";
import type { ActiveRoster, RosterMember, UUID } from "@/modules/classes";
import type { Result } from "@/modules/shared";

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
      setError("Peserta kelas belum dapat dikeluarkan. Coba lagi.");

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
      className="fixed inset-0 m-auto w-[min(92vw,32rem)] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-950/40"
      onCancel={(event) => {
        event.preventDefault();

        if (!isSaving) onClose();
      }}
      ref={dialogRef}
    >
      <div className="space-y-5 p-6">
        <div>
          <h2 className="text-lg font-bold text-slate-950" id="remove-student-title">
            Konfirmasi keluarkan peserta
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Keluarkan {student.name} ({student.nim}) dari kelas ini?
          </p>
        </div>
        {error ? (
          <p
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        <footer className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            disabled={isSaving}
            onClick={onClose}
            type="button"
          >
            Batal
          </button>
          <button
            className="min-h-11 rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
            disabled={isSaving}
            onClick={() => void confirmRemoval()}
            type="button"
          >
            {isSaving ? "Menyimpan..." : "Konfirmasi keluarkan"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
