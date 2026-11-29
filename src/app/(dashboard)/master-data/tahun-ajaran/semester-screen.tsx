"use client";

import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import type { SemesterDto, SemesterInput } from "@/modules/master-data";
import { SemesterDialog } from "./semester-dialog";
import type { SemesterDialogState } from "./semester-dialog";
import { semesterLabel, sortSemesters } from "./semester-list-utils";
import { SemesterTable } from "./semester-table";

type SemesterScreenProps = {
  classSemesterIds: string[];
  initialSemesters: SemesterDto[];
};

const deleteBlockedMessage = "Semester masih memiliki kelas dan tidak dapat dihapus.";

function editedSemester(dialog: SemesterDialogState | null): SemesterDto | undefined {
  if (dialog?.kind !== "form") return undefined;

  if (dialog.mode !== "edit") return undefined;

  return dialog.semester;
}

function semesterFromInput(input: SemesterInput, existing?: SemesterDto): SemesterDto {
  const now = new Date().toISOString();

  return {
    id: existing?.id ?? crypto.randomUUID(),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    ...input,
    active: existing?.active ?? input.active ?? false,
  };
}

export function SemesterScreen({
  classSemesterIds,
  initialSemesters,
}: SemesterScreenProps): React.JSX.Element {
  const [semesters, setSemesters] = useState(() => sortSemesters(initialSemesters));
  const [dialog, setDialog] = useState<SemesterDialogState | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const addSemesterRef = useRef<HTMLButtonElement>(null);
  const activeCount = semesters.filter((semester) => semester.active).length;

  function openCreate(): void {
    setDialog({ kind: "form", mode: "create" });
  }

  function openEdit(semester: SemesterDto): void {
    setDialog({ kind: "form", mode: "edit", semester });
  }

  function openDelete(semester: SemesterDto): void {
    setDialog({ kind: "delete", semester });
  }

  function saveSemester(input: SemesterInput): string | undefined {
    const saved = semesterFromInput(input, editedSemester(dialog));

    const duplicate = semesters.some(
      (semester) =>
        semester.id !== saved.id &&
        semester.startYear === saved.startYear &&
        semester.term === saved.term,
    );

    if (duplicate) return "Kombinasi tahun ajaran dan jenis semester sudah digunakan.";

    setSemesters((current) =>
      sortSemesters([...current.filter((semester) => semester.id !== saved.id), saved]),
    );
    setDialog(null);
    setAnnouncement(`${semesterLabel(saved)} berhasil disimpan.`);
  }

  function activateSemester(semester: SemesterDto): void {
    const active = !semester.active;
    const updated = { ...semester, active, updatedAt: new Date().toISOString() };

    setSemesters((current) =>
      sortSemesters(current.map((item) => (item.id === semester.id ? updated : item))),
    );
    setAnnouncement(
      `${semesterLabel(semester)} berhasil ${active ? "diaktifkan" : "dinonaktifkan"}.`,
    );
  }

  function confirmDelete(): void {
    if (dialog?.kind !== "delete") return;

    const { id } = dialog.semester;

    if (classSemesterIds.includes(id)) {
      setDialog({ ...dialog, error: deleteBlockedMessage });

      return;
    }

    setSemesters((current) => current.filter((semester) => semester.id !== id));
    setDialog(null);
  }

  return (
    <main className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Data master</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Semester</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Kelola tahun ajaran, tipe semester, dan status yang tersedia untuk pembuatan kelas.
          </p>
        </div>
        <button
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={openCreate}
          ref={addSemesterRef}
          type="button"
        >
          <Plus aria-hidden="true" size={18} />
          Tambah semester
        </button>
      </header>

      <section
        aria-label="Daftar semester"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-5 sm:px-6">
          <div>
            <h2 className="text-base font-bold text-slate-950">Tahun ajaran dan semester</h2>
            <p className="mt-1 text-sm text-slate-600">
              Semester aktif tersedia untuk pembuatan kelas.
            </p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-900">
            {activeCount} semester aktif
          </span>
        </div>

        {semesters.length > 0 ? (
          <SemesterTable
            onActivate={activateSemester}
            onEdit={openEdit}
            onRemove={openDelete}
            semesters={semesters}
          />
        ) : (
          <div className="px-6 py-12 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-600">
              <span aria-hidden="true" className="text-xl">
                ◷
              </span>
            </span>
            <h3 className="mt-4 text-base font-bold text-slate-900">Belum ada semester.</h3>
            <p className="mt-1 text-sm text-slate-600">
              Tambahkan tahun ajaran dan semester pertama.
            </p>
          </div>
        )}
      </section>

      <p aria-live="polite" className="sr-only" role="status">
        {announcement}
      </p>

      {dialog ? (
        <SemesterDialog
          key={dialog.kind === "form" ? `form-${dialog.mode}` : "delete"}
          dialog={dialog}
          fallbackFocusRef={addSemesterRef}
          onClose={() => setDialog(null)}
          onConfirmDelete={confirmDelete}
          onSave={saveSemester}
        />
      ) : null}
    </main>
  );
}
