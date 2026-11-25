"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { ProgramStudiForm } from "./program-studi-form";
import type { ProgramInput } from "@/modules/master-data/schemas";
import type { ProgramDto } from "@/modules/master-data/types";

export type ProgramStudiDialogState =
  | { kind: "form"; mode: "create" }
  | { kind: "form"; mode: "edit"; program: ProgramDto }
  | { kind: "details"; program: ProgramDto }
  | { kind: "delete"; program: ProgramDto; error?: string };

type ProgramStudiDialogProps = {
  dialog: ProgramStudiDialogState;
  onClose: () => void;
  onEdit: (program: ProgramDto) => void;
  onSave: (input: ProgramInput) => void;
  onConfirmDelete: () => void;
};

function dialogTitle(dialog: ProgramStudiDialogState): string {
  if (dialog.kind === "form") {
    return dialog.mode === "create" ? "Tambah program studi" : "Ubah program studi";
  }

  if (dialog.kind === "details") return "Rincian program studi";

  return "Konfirmasi penghapusan";
}

function ProgramDetails({ program }: { program: ProgramDto }): React.JSX.Element {
  const details = [
    { label: "Kode", value: program.code },
    { label: "Nama program studi", value: program.name },
    { label: "Jenjang", value: program.level },
    { label: "Kapasitas", value: String(program.defaultCapacity) },
  ];

  return (
    <dl className="grid gap-4 px-6 py-5 sm:grid-cols-2">
      {details.map((detail) => (
        <div className="min-w-0 rounded-xl bg-slate-50 px-4 py-3" key={detail.label}>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {detail.label}
          </dt>
          <dd className="mt-1 break-words text-sm font-semibold text-slate-900">{detail.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProgramStudiDialog({
  dialog,
  onClose,
  onEdit,
  onSave,
  onConfirmDelete,
}: ProgramStudiDialogProps): React.JSX.Element {
  const title = dialogTitle(dialog);
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;

    const initialFocusTarget =
      dialogRef.current?.querySelector<HTMLElement>("input:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>("select:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>("button:not([disabled])");

    initialFocusTarget?.focus();

    return () => {
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, []);

  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>): void {
    if (event.key === "Escape") onClose();

    if (event.key === "Tab") {
      const focusableElements = event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );

      const firstFocusable = focusableElements.item(0);
      const lastFocusable = focusableElements.item(focusableElements.length - 1);

      if (event.shiftKey && document.activeElement === firstFocusable) {
        event.preventDefault();
        lastFocusable.focus();
      }

      if (!event.shiftKey && document.activeElement === lastFocusable) {
        event.preventDefault();
        firstFocusable.focus();
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="program-dialog-title"
        aria-modal="true"
        className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20"
        onKeyDown={handleKeyDown}
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
              Data master
            </p>
            <h2
              className="mt-1 text-xl font-bold tracking-tight text-slate-950"
              id="program-dialog-title"
            >
              {title}
            </h2>
            {dialog.kind === "delete" ? (
              <p className="mt-1 text-sm text-slate-600">{dialog.program.code}</p>
            ) : null}
          </div>
          <button
            aria-label="Tutup dialog"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" size={18} />
          </button>
        </header>

        {dialog.kind === "form" ? (
          <ProgramStudiForm
            key={dialog.mode === "edit" ? dialog.program.id : "new-program"}
            onCancel={onClose}
            onSave={onSave}
            program={dialog.mode === "edit" ? dialog.program : undefined}
          />
        ) : null}

        {dialog.kind === "details" ? (
          <>
            <ProgramDetails program={dialog.program} />
            <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 px-6 py-4 sm:flex-row sm:justify-end">
              <button
                className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                onClick={onClose}
                type="button"
              >
                Tutup
              </button>
              <button
                className="min-h-11 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900"
                onClick={() => onEdit(dialog.program)}
                type="button"
              >
                Ubah program studi
              </button>
            </footer>
          </>
        ) : null}

        {dialog.kind === "delete" ? (
          <div className="space-y-5 px-6 py-5">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
              Hapus program studi <strong>{dialog.program.name}</strong>? Jika masih dipakai data
              akademik, penghapusan akan ditolak dan data tetap tersimpan.
            </div>
            {dialog.error ? (
              <p
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
                role="alert"
              >
                {dialog.error}
              </p>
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
                  onClick={onConfirmDelete}
                  type="button"
                >
                  Konfirmasi hapus
                </button>
              ) : null}
            </footer>
          </div>
        ) : null}
      </section>
    </div>
  );
}
