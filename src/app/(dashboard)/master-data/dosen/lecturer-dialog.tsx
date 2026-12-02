"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { LecturerDto, LecturerInput } from "@/modules/master-data";
import { LecturerForm } from "./lecturer-form";

export type LecturerDialogState =
  | { kind: "form"; mode: "create"; error?: string }
  | { kind: "form"; mode: "edit"; lecturer: LecturerDto; error?: string }
  | { kind: "delete"; lecturer: LecturerDto; error?: string };

type LecturerDialogProps = {
  dialog: LecturerDialogState;
  isPending: boolean;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
  onSave: (input: LecturerInput) => Promise<void>;
};

function dialogTitle(dialog: LecturerDialogState): string {
  if (dialog.kind === "delete") return "Konfirmasi penghapusan";

  return dialog.mode === "create" ? "Tambah dosen" : "Ubah data dosen";
}

export function LecturerDialog({
  dialog,
  isPending,
  onClose,
  onConfirmDelete,
  onSave,
}: LecturerDialogProps): React.JSX.Element {
  const title = dialogTitle(dialog);
  const modalRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const modal = modalRef.current;
    const restoreFocusTo = document.activeElement;

    if (!modal) return;

    modal.showModal?.();
    modal.setAttribute("open", "");

    return () => {
      if (modal.open) {
        modal.close?.();
        modal.removeAttribute("open");
      }

      if (restoreFocusTo instanceof HTMLElement) restoreFocusTo.focus();
    };
  }, []);

  return (
    <dialog
      aria-labelledby="lecturer-dialog-title"
      className="m-auto max-h-[min(90vh,48rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-slate-950/45"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;

        const focusableElements = event.currentTarget.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );

        const firstFocusableElement = focusableElements.item(0);

        const lastFocusableElement = focusableElements.item(focusableElements.length - 1);

        if (!firstFocusableElement || !lastFocusableElement) return;

        if (event.shiftKey && document.activeElement === firstFocusableElement) {
          event.preventDefault();
          lastFocusableElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastFocusableElement) {
          event.preventDefault();
          firstFocusableElement.focus();
        }
      }}
      ref={modalRef}
    >
      <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Data master</p>
          <h2 className="mt-1 text-xl font-bold text-slate-950" id="lecturer-dialog-title">
            {title}
          </h2>
        </div>
        <button
          aria-label="Tutup dialog"
          className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" size={18} />
        </button>
      </header>

      {dialog.kind === "form" ? (
        <>
          {dialog.error ? (
            <p
              className="mx-6 mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
              role="alert"
            >
              {dialog.error}
            </p>
          ) : null}
          <LecturerForm
            key={dialog.mode === "edit" ? dialog.lecturer.id : "create"}
            lecturer={dialog.mode === "edit" ? dialog.lecturer : undefined}
            onCancel={onClose}
            onSave={onSave}
            submitLabel={dialog.mode === "create" ? "Simpan dosen" : "Simpan perubahan"}
          />
        </>
      ) : (
        <div className="space-y-5 px-6 py-5">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
            Hapus data dosen <strong>{dialog.lecturer.name}</strong>? Jika masih ditugaskan pada
            kelas, penghapusan akan ditolak.
          </div>
          {dialog.error ? (
            <>
              <p
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
                role="alert"
              >
                {dialog.error}
              </p>
            </>
          ) : null}
          <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              onClick={onClose}
              type="button"
            >
              Batal
            </button>
            {!dialog.error ? (
              <button
                className="min-h-11 rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800"
                disabled={isPending}
                onClick={onConfirmDelete}
                type="button"
              >
                Konfirmasi hapus
              </button>
            ) : null}
          </footer>
        </div>
      )}
    </dialog>
  );
}
