"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import type { SemesterChanges, SemesterDto, SemesterInput, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { SemesterDialog } from "./semester-dialog";
import type { SemesterDialogState } from "./semester-dialog";
import { semesterLabel, sortSemesters } from "./semester-list-utils";
import { SemesterTable } from "./semester-table";

export type SemesterScreenActions = {
  create: (input: SemesterInput) => Promise<Result<SemesterDto>>;
  update: (id: UUID, changes: SemesterChanges) => Promise<Result<SemesterDto>>;
  remove: (id: UUID) => Promise<Result<{ id: UUID }>>;
  setActive: (id: UUID, active: boolean) => Promise<Result<SemesterDto>>;
};

type SemesterScreenProps = {
  actions: SemesterScreenActions;
  initialError?: string;
  initialSemesters: SemesterDto[];
  initialPage: { page: number; limit: number; total: number };
};

const unavailableMessage = "Semester belum dapat diproses. Coba lagi nanti.";

function editedSemester(dialog: SemesterDialogState | null): SemesterDto | undefined {
  if (dialog?.kind !== "form" || dialog.mode !== "edit") return undefined;

  return dialog.semester;
}

function unavailable<T>(): Result<T> {
  return {
    ok: false,
    error: {
      code: "DEPENDENCY_UNAVAILABLE",
      message: unavailableMessage,
    },
  };
}

export function SemesterScreen({
  actions,
  initialError,
  initialSemesters,
  initialPage,
}: SemesterScreenProps): React.JSX.Element {
  const semesters = sortSemesters(initialSemesters);
  const [dialog, setDialog] = useState<SemesterDialogState | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [actionError, setActionError] = useState<string>();
  const [pendingSemesterId, setPendingSemesterId] = useState<UUID | null>(null);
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

  async function saveSemester(input: SemesterInput): Promise<Result<SemesterDto>> {
    const editing = editedSemester(dialog);
    let result: Result<SemesterDto>;

    try {
      if (editing) {
        const changes: SemesterChanges = {
          startYear: input.startYear,
          endYear: input.endYear,
          term: input.term,
        };

        result = await actions.update(editing.id, changes);
      } else {
        result = await actions.create(input);
      }
    } catch {
      result = unavailable<SemesterDto>();
    }

    if (!result.ok) return result;

    setDialog(null);
    setActionError(undefined);
    setAnnouncement(`${semesterLabel(result.data)} berhasil disimpan.`);

    return result;
  }

  async function activateSemester(semester: SemesterDto): Promise<void> {
    if (pendingSemesterId) return;

    setPendingSemesterId(semester.id);
    setActionError(undefined);

    try {
      const result = await actions.setActive(semester.id, !semester.active);

      if (!result.ok) {
        setActionError(result.error.message);

        return;
      }

      setAnnouncement(
        `${semesterLabel(result.data)} berhasil ${result.data.active ? "diaktifkan" : "dinonaktifkan"}.`,
      );
    } catch {
      setActionError(unavailableMessage);
    } finally {
      setPendingSemesterId(null);
    }
  }

  async function confirmDelete(): Promise<void> {
    if (dialog?.kind !== "delete" || pendingSemesterId) return;

    const deletingDialog = dialog;
    setPendingSemesterId(deletingDialog.semester.id);

    try {
      const result = await actions.remove(deletingDialog.semester.id);

      if (!result.ok) {
        setDialog((current) =>
          current === deletingDialog ? { ...deletingDialog, error: result.error.message } : current,
        );

        return;
      }

      setDialog((current) => (current === deletingDialog ? null : current));
      setActionError(undefined);
      setAnnouncement(`${semesterLabel(deletingDialog.semester)} berhasil dihapus.`);
    } catch {
      setDialog((current) =>
        current === deletingDialog ? { ...deletingDialog, error: unavailableMessage } : current,
      );
    } finally {
      setPendingSemesterId(null);
    }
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

      {actionError ? (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          role="alert"
        >
          {actionError}
        </p>
      ) : null}

      <section
        aria-busy={pendingSemesterId !== null}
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

        {initialError ? (
          <p
            className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            role="alert"
          >
            {initialError}
          </p>
        ) : semesters.length > 0 ? (
          <SemesterTable
            onActivate={activateSemester}
            onEdit={openEdit}
            onRemove={openDelete}
            pendingSemesterId={pendingSemesterId}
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

      {initialPage.total > initialPage.limit ? (
        <nav
          aria-label="Paginasi semester"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-slate-600">
            Halaman {initialPage.page} dari {Math.ceil(initialPage.total / initialPage.limit)}
          </p>
          <div className="flex gap-2">
            {initialPage.page > 1 ? (
              <Link
                aria-label="Halaman sebelumnya"
                className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                href={`?page=${initialPage.page - 1}`}
              >
                Sebelumnya
              </Link>
            ) : null}
            {initialPage.page * initialPage.limit < initialPage.total ? (
              <Link
                aria-label="Halaman berikutnya"
                className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                href={`?page=${initialPage.page + 1}`}
              >
                Berikutnya
              </Link>
            ) : null}
          </div>
        </nav>
      ) : null}

      <p aria-live="polite" className="sr-only" role="status">
        {announcement}
      </p>

      {dialog ? (
        <SemesterDialog
          key={dialog.kind === "form" ? `form-${dialog.mode}` : "delete"}
          dialog={dialog}
          fallbackFocusRef={addSemesterRef}
          isPending={pendingSemesterId !== null}
          onClose={() => setDialog(null)}
          onConfirmDelete={confirmDelete}
          onSave={saveSemester}
        />
      ) : null}
    </main>
  );
}
