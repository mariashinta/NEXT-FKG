"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ProgramDto, StudentDto, StudentInput, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { MahasiswaForm } from "./mahasiswa-form";

export type MahasiswaDialogState =
  | { kind: "form"; mode: "create" }
  | { kind: "form"; mode: "edit"; student: StudentDto }
  | { kind: "delete"; student: StudentDto };

type MahasiswaDialogProps = {
  dialog: MahasiswaDialogState;
  onClose: () => void;
  onSave: (input: StudentInput) => Promise<Result<StudentDto>>;
  onConfirmDelete: (id: UUID) => Promise<Result<{ id: UUID }>>;
  programs: ProgramDto[];
};

function dialogTitle(dialog: MahasiswaDialogState): string {
  if (dialog.kind === "delete") return "Konfirmasi penghapusan";

  return dialog.mode === "create" ? "Tambah mahasiswa" : "Ubah mahasiswa";
}

function wrappedFocusTarget(dialog: HTMLElement, shiftKey: boolean): HTMLElement | undefined {
  const focusable = dialog.querySelectorAll<HTMLElement>(
    "button:not([disabled]), input:not([disabled]), select:not([disabled])",
  );

  if (focusable.length === 0) return undefined;

  const first = focusable.item(0);
  const last = focusable.item(focusable.length - 1);

  if (shiftKey && document.activeElement === first) return last;

  if (!shiftKey && document.activeElement === last) return first;

  return undefined;
}

function DeleteStudent({
  student,
  onCancel,
  onConfirm,
}: {
  student: StudentDto;
  onCancel: () => void;
  onConfirm: (id: UUID) => Promise<Result<{ id: UUID }>>;
}): React.JSX.Element {
  const [error, setError] = useState<string | null>(null);
  const [relationBlocked, setRelationBlocked] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (relationBlocked) cancelRef.current?.focus();
  }, [relationBlocked]);

  async function confirmDelete(): Promise<void> {
    if (isDeleting) return;

    setError(null);
    setRelationBlocked(false);
    setIsDeleting(true);

    try {
      const result = await onConfirm(student.id);

      if (result.ok) {
        onCancel();

        return;
      }

      setRelationBlocked(result.error.code === "MASTER_IN_USE");
      setError(result.error.message);
    } catch {
      setError("Data mahasiswa belum dapat diproses. Coba lagi.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-5 px-6 py-5">
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
        Hapus mahasiswa <strong>{student.name}</strong>? Mahasiswa yang tercatat pada kelas tidak
        dapat dihapus dan riwayat kelasnya tetap tersimpan.
      </div>
      {error ? (
        <div
          className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          role="alert"
        >
          <p className="font-semibold">{error}</p>
          {relationBlocked ? (
            <p>Riwayat kelas tetap utuh. Hapus keikutsertaan kelas terlebih dahulu.</p>
          ) : null}
        </div>
      ) : null}
      <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <button
          className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          onClick={onCancel}
          ref={cancelRef}
          type="button"
        >
          Batal
        </button>
        {!relationBlocked ? (
          <button
            className="min-h-11 rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800 disabled:cursor-wait disabled:bg-rose-600"
            disabled={isDeleting}
            onClick={() => void confirmDelete()}
            type="button"
          >
            {isDeleting ? "Menghapus…" : "Konfirmasi hapus"}
          </button>
        ) : null}
      </footer>
    </div>
  );
}

export function MahasiswaDialog({
  dialog,
  onClose,
  onSave,
  onConfirmDelete,
  programs,
}: MahasiswaDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLElement>(null);
  const title = dialogTitle(dialog);

  useEffect(() => {
    const previouslyFocused = document.activeElement;

    const initialFocus = dialogRef.current?.querySelector<HTMLElement>(
      "input:not([disabled]), select:not([disabled]), button:not([disabled])",
    );

    initialFocus?.focus();

    return () => {
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>): void {
    if (event.key === "Escape") {
      onClose();

      return;
    }

    if (event.key !== "Tab") return;

    const focusTarget = wrappedFocusTarget(event.currentTarget, event.shiftKey);

    if (!focusTarget) return;

    event.preventDefault();
    focusTarget.focus();
  }

  const student = "student" in dialog ? dialog.student : undefined;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="student-dialog-title"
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
              id="student-dialog-title"
            >
              {title}
            </h2>
            {student ? <p className="mt-1 text-sm text-slate-600">{student.nim}</p> : null}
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
          <MahasiswaForm
            key={student?.id ?? "new-student"}
            student={student}
            onCancel={onClose}
            onSave={onSave}
            programs={programs}
          />
        ) : (
          <DeleteStudent student={dialog.student} onCancel={onClose} onConfirm={onConfirmDelete} />
        )}
      </section>
    </div>
  );
}
