"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { SemesterDto, SemesterInput } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { semesterLabel } from "./semester-list-utils";
import { SemesterForm } from "./semester-form";

export type SemesterDialogState =
  | { kind: "form"; mode: "create" }
  | { kind: "form"; mode: "edit"; semester: SemesterDto }
  | { kind: "delete"; semester: SemesterDto; error?: string };

type SemesterDialogProps = {
  dialog: SemesterDialogState;
  fallbackFocusRef: React.RefObject<HTMLButtonElement | null>;
  isPending: boolean;
  onClose: () => void;
  onSave: (input: SemesterInput) => Promise<Result<SemesterDto>>;
  onConfirmDelete: () => Promise<void>;
};

function dialogTitle(dialog: SemesterDialogState): string {
  if (dialog.kind === "delete") return "Konfirmasi penghapusan";

  return dialog.mode === "create" ? "Tambah semester" : "Ubah semester";
}

export function SemesterDialog({
  dialog,
  fallbackFocusRef,
  isPending,
  onClose,
  onSave,
  onConfirmDelete,
}: SemesterDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLElement>(null);
  const title = dialogTitle(dialog);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const fallbackFocusTarget = fallbackFocusRef.current;

    const initialFocusTarget = dialogRef.current?.querySelector<HTMLElement>(
      "input:not([disabled]), select:not([disabled]), button:not([disabled])",
    );

    initialFocusTarget?.focus();

    return () => {
      const target =
        previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected
          ? previouslyFocused
          : fallbackFocusTarget;

      target?.focus();
    };
  }, [fallbackFocusRef]);

  function keepFocusInside(event: React.KeyboardEvent<HTMLElement>): void {
    if (event.key === "Escape") onClose();

    if (event.key !== "Tab") return;

    const focusableElements = event.currentTarget.querySelectorAll<HTMLElement>(
      "button:not([disabled]), input:not([disabled]), select:not([disabled])",
    );

    const first = focusableElements.item(0);
    const last = focusableElements.item(focusableElements.length - 1);

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/45 p-4">
      <section
        aria-labelledby="semester-dialog-title"
        aria-modal="true"
        className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl"
        onKeyDown={keepFocusInside}
        ref={dialogRef}
        role="dialog"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-950" id="semester-dialog-title">
              {title}
            </h2>
            {dialog.kind === "delete" ? (
              <p className="mt-1 break-words text-sm text-slate-600">
                {semesterLabel(dialog.semester)}
              </p>
            ) : null}
          </div>
          <button
            aria-label="Tutup dialog"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" size={18} />
          </button>
        </header>

        {dialog.kind === "form" ? (
          <SemesterForm
            key={dialog.mode === "edit" ? dialog.semester.id : "new-semester"}
            onCancel={onClose}
            onSave={onSave}
            semester={dialog.mode === "edit" ? dialog.semester : undefined}
          />
        ) : (
          <div className="space-y-5 px-6 py-5">
            {dialog.error ? (
              <p
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
                role="alert"
              >
                {dialog.error}
              </p>
            ) : null}
            <p className="text-sm leading-6 text-slate-700">
              Yakin ingin menghapus semester ini? Data yang sudah memiliki kelas tidak dapat
              dihapus.
            </p>
            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                className="min-h-10 rounded-lg px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                onClick={onClose}
                type="button"
              >
                Batal
              </button>
              <button
                className="min-h-10 rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 disabled:cursor-wait disabled:opacity-60"
                disabled={isPending}
                onClick={onConfirmDelete}
                type="button"
              >
                {isPending ? "Menghapus..." : "Konfirmasi hapus"}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
