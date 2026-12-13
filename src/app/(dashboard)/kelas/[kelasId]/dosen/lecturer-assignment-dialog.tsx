"use client";

import { useEffect, useRef, useState } from "react";
import type { LecturerDto } from "@/modules/master-data";
import { classControl } from "../../class-patterns";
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
      aria-busy={isPending}
      aria-labelledby="lecturer-assignment-dialog-title"
      className="fixed inset-0 m-auto max-h-[min(90vh,48rem)] w-[min(94vw,34rem)] overflow-y-auto rounded-card border border-line bg-surface p-0 shadow-2xl backdrop:bg-navy-deep/45"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={keepDialogFocusInside}
      ref={dialogRef}
    >
      <div className="space-y-[13px] p-[21px]">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-blue">
              Dosen pengampu
            </p>
            <h2
              className="mt-1.5 font-heading text-[18px] font-extrabold tracking-[-0.4px] text-ink"
              id="lecturer-assignment-dialog-title"
            >
              Tambah Dosen Pengampu
            </h2>
          </div>
          <button
            aria-label="Tutup dialog"
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#f2f5f7] text-lg text-muted transition hover:text-ink disabled:cursor-wait disabled:opacity-60"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </header>

        <label className="grid gap-1.5">
          <span className="text-[10px] font-bold text-[#506174]">Filter departemen pengampu</span>
          <select
            className={`${classControl} w-full`}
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
            className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium leading-[1.5] text-danger"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <div className="grid gap-1.5">
          <p className="text-[10px] font-bold text-[#506174]">Pilih dosen</p>
          <p className="text-[9px] text-muted">Pilih satu atau beberapa nama dari daftar.</p>

          {visibleLecturers.length > 0 ? (
            <ul
              aria-label="Pilihan dosen pengampu"
              className="max-h-72 divide-y divide-[#edf1f4] overflow-y-auto rounded-[9px] border border-line"
            >
              {visibleLecturers.map((lecturer) => (
                <li key={lecturer.id} className="flex min-h-12 items-center gap-3 px-4 py-3">
                  <input
                    checked={selectedIds.has(lecturer.id)}
                    className="size-4 shrink-0 accent-navy"
                    disabled={isPending}
                    id={`lecturer-${lecturer.id}`}
                    onChange={() => toggleLecturer(lecturer.id)}
                    type="checkbox"
                  />
                  <label
                    className="min-w-0 flex-1 cursor-pointer"
                    htmlFor={`lecturer-${lecturer.id}`}
                  >
                    <span className="block break-words text-[11px] font-bold text-ink">
                      {lecturer.name}
                    </span>
                    <span className="mt-0.5 block break-words text-[10px] leading-4 text-muted">
                      NIP {lecturer.nip} · {lecturer.department}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-[9px] border border-line bg-[#f7fafc] px-4 py-5 text-[10px] text-muted">
              Tidak ada dosen aktif yang sesuai dengan filter departemen.
            </p>
          )}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-[13px] text-sm font-bold text-navy transition hover:bg-[#f7fafc] disabled:cursor-wait disabled:opacity-60"
            disabled={isPending}
            onClick={onClose}
            type="button"
          >
            Batal
          </button>
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-navy bg-navy px-[13px] text-sm font-bold text-white shadow-[0_4px_10px_rgba(24,58,92,0.14)] transition hover:border-blue hover:bg-blue disabled:cursor-wait disabled:border-navy/70 disabled:bg-navy/70"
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
