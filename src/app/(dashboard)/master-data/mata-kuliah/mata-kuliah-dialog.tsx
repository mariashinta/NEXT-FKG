"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Result } from "@/modules/shared";
import type { CourseDto, CourseInput, ProgramDto, UUID } from "@/modules/master-data";
import { MataKuliahDetails } from "./mata-kuliah-details";
import { MataKuliahForm } from "./mata-kuliah-form";

export type MataKuliahDialogState =
  | { kind: "form"; mode: "create" }
  | { kind: "form"; mode: "edit"; course: CourseDto }
  | { kind: "details"; course: CourseDto }
  | { kind: "delete"; course: CourseDto };

type MataKuliahDialogProps = {
  dialog: MataKuliahDialogState;
  programs: ProgramDto[];
  onClose: () => void;
  onEdit: (course: CourseDto) => void;
  onSave: (input: CourseInput) => Promise<Result<CourseDto>>;
  onConfirmDelete: (id: UUID) => Promise<Result<{ id: UUID }>>;
};

function dialogTitle(dialog: MataKuliahDialogState): string {
  if (dialog.kind === "form") {
    return dialog.mode === "create" ? "Tambah mata kuliah" : "Ubah mata kuliah";
  }

  if (dialog.kind === "details") return "Rincian mata kuliah";

  return "Konfirmasi penghapusan";
}

function CourseDetailsDialog({
  course,
  programs,
  onClose,
  onEdit,
}: {
  course: CourseDto;
  programs: ProgramDto[];
  onClose: () => void;
  onEdit: (course: CourseDto) => void;
}): React.JSX.Element {
  return (
    <>
      <MataKuliahDetails course={course} programs={programs} />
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
          onClick={() => onEdit(course)}
          type="button"
        >
          Ubah mata kuliah
        </button>
      </footer>
    </>
  );
}

function CourseDeleteDialog({
  course,
  onCancel,
  onConfirm,
}: {
  course: CourseDto;
  onCancel: () => void;
  onConfirm: (id: UUID) => Promise<Result<{ id: UUID }>>;
}): React.JSX.Element {
  const [error, setError] = useState<string | null>(null);
  const [relationBlocked, setRelationBlocked] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function confirmDelete(): Promise<void> {
    if (isDeleting) return;

    setError(null);
    setRelationBlocked(false);
    setIsDeleting(true);

    try {
      const result = await onConfirm(course.id);

      if (result.ok) {
        onCancel();

        return;
      }

      setRelationBlocked(result.error.code === "MASTER_IN_USE");
      setError(result.error.message);
    } catch {
      setRelationBlocked(false);
      setError("Data mata kuliah belum dapat diproses. Coba lagi.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-5 px-6 py-5">
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
        Hapus mata kuliah <strong>{course.name}</strong>? Jika masih dipakai kelas, penghapusan akan
        ditolak dan data tetap tersimpan.
      </div>
      {error ? (
        <div
          className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          role="alert"
        >
          <p className="font-semibold">{error}</p>
          {relationBlocked ? (
            <p>Perbaiki kelas terkait terlebih dahulu sebelum menghapus mata kuliah.</p>
          ) : null}
        </div>
      ) : null}
      <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <button
          className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          onClick={onCancel}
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

function MataKuliahDialogBody({
  dialog,
  programs,
  onClose,
  onEdit,
  onSave,
  onConfirmDelete,
}: MataKuliahDialogProps): React.JSX.Element {
  if (dialog.kind === "form") {
    return (
      <MataKuliahForm
        key={dialog.mode === "edit" ? dialog.course.id : "new-course"}
        course={dialog.mode === "edit" ? dialog.course : undefined}
        onCancel={onClose}
        onSave={onSave}
        programs={programs}
      />
    );
  }

  if (dialog.kind === "details") {
    return (
      <CourseDetailsDialog
        course={dialog.course}
        onClose={onClose}
        onEdit={onEdit}
        programs={programs}
      />
    );
  }

  return (
    <CourseDeleteDialog course={dialog.course} onCancel={onClose} onConfirm={onConfirmDelete} />
  );
}

export function MataKuliahDialog({
  dialog,
  programs,
  onClose,
  onEdit,
  onSave,
  onConfirmDelete,
}: MataKuliahDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLElement>(null);
  const title = dialogTitle(dialog);

  useEffect(() => {
    const previouslyFocused = document.activeElement;

    const initialFocusTarget =
      dialogRef.current?.querySelector<HTMLElement>("input:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>("select:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>("button:not([disabled])");

    initialFocusTarget?.focus();

    return () => {
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, []);

  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>): void {
    if (event.key === "Escape") onClose();

    if (event.key !== "Tab") return;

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

  const courseCode = "course" in dialog ? dialog.course.code : null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="course-dialog-title"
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
              id="course-dialog-title"
            >
              {title}
            </h2>
            {courseCode ? <p className="mt-1 text-sm text-slate-600">{courseCode}</p> : null}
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
        <MataKuliahDialogBody
          dialog={dialog}
          onClose={onClose}
          onEdit={onEdit}
          onSave={onSave}
          onConfirmDelete={onConfirmDelete}
          programs={programs}
        />
      </section>
    </div>
  );
}
