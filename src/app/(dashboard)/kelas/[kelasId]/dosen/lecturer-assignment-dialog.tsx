"use client";

import { useEffect, useRef, useState } from "react";
import type { LecturerDto } from "@/modules/master-data";
import { sortLecturers } from "./lecturer-assignment-utils";

type AssignmentDialogProps = {
  departments: string[];
  lecturers: LecturerDto[];
  error?: string;
  isPending: boolean;
  onAdd: (lecturers: LecturerDto[]) => void;
  onClose: () => void;
};

function useAssignmentDialog(dialogRef: { current: HTMLDialogElement | null }): void {
  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    const restoreFocusTo = document.activeElement;
    dialog.showModal?.();
    dialog.setAttribute("open", "");

    return () => {
      if (dialog.open) dialog.close?.();
      dialog.removeAttribute("open");

      if (restoreFocusTo instanceof HTMLElement) restoreFocusTo.focus();
    };
  }, [dialogRef]);
}

function keepDialogFocusInside(event: React.KeyboardEvent<HTMLDialogElement>): void {
  if (event.key !== "Tab") return;

  const focusable = event.currentTarget.querySelectorAll<HTMLElement>(
    'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
  );

  const first = focusable.item(0);
  const last = focusable.item(focusable.length - 1);

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first?.focus();
  }
}

export function LecturerAssignmentDialog({
  departments,
  lecturers,
  error,
  isPending,
  onAdd,
  onClose,
}: AssignmentDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [department, setDepartment] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  useAssignmentDialog(dialogRef);

  const visibleLecturers = sortLecturers(
    lecturers.filter((lecturer) => !department || lecturer.department === department),
  );

  function toggleLecturer(lecturerId: string): void {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (next.has(lecturerId)) next.delete(lecturerId);
      else next.add(lecturerId);

      return next;
    });
  }

  return (
    <dialog
      aria-labelledby="lecturer-assignment-dialog-title"
      aria-busy={isPending}
      className="m-auto max-h-[min(90vh,48rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-slate-950/45"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={keepDialogFocusInside}
      ref={dialogRef}
    >
      <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
            Pilih dosen pengampu
          </p>
          <h2
            className="mt-1 text-xl font-bold text-slate-950"
            id="lecturer-assignment-dialog-title"
          >
            Tambah Dosen Pengampu
          </h2>
        </div>
        <button
          aria-label="Tutup dialog"
          className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          onClick={onClose}
          type="button"
        >
          Tutup
        </button>
      </header>

      <div className="space-y-5 px-6 py-5">
        <label className="grid gap-2 text-sm font-semibold text-slate-700">
          Filter departemen pengampu
          <select
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900"
            onChange={(event) => setDepartment(event.currentTarget.value)}
            value={department}
          >
            <option value="">Semua departemen</option>
            {departments.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        {error ? (
          <p
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        {visibleLecturers.length > 0 ? (
          <ul
            aria-label="Pilihan dosen pengampu"
            className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200"
          >
            {visibleLecturers.map((lecturer) => (
              <li key={lecturer.id} className="flex min-h-12 items-center gap-3 px-4 py-3">
                <input
                  checked={selectedIds.has(lecturer.id)}
                  className="size-4 shrink-0 accent-teal-800"
                  disabled={isPending}
                  id={`lecturer-${lecturer.id}`}
                  onChange={() => toggleLecturer(lecturer.id)}
                  type="checkbox"
                />
                <label
                  className="min-w-0 flex-1 cursor-pointer"
                  htmlFor={`lecturer-${lecturer.id}`}
                >
                  <span className="block break-words text-sm font-semibold text-slate-900">
                    {lecturer.name}
                  </span>
                  <span className="mt-1 block break-words text-xs leading-5 text-slate-600">
                    NIP {lecturer.nip} · {lecturer.department}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-600">
            Tidak ada dosen aktif yang sesuai dengan filter departemen.
          </p>
        )}

        <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <button
            className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            disabled={isPending}
            onClick={onClose}
            type="button"
          >
            Batal
          </button>
          <button
            className="min-h-11 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:bg-slate-300"
            disabled={selectedIds.size === 0 || isPending}
            onClick={() => onAdd(lecturers.filter(({ id }) => selectedIds.has(id)))}
            type="button"
          >
            {isPending ? "Menambahkan pilihan..." : "Tambahkan pilihan"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
