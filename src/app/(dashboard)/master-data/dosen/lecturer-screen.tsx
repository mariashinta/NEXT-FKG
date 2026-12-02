"use client";

import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";
import type { LecturerChanges, LecturerDto, LecturerInput, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { LecturerDialog } from "./lecturer-dialog";
import type { LecturerDialogState } from "./lecturer-dialog";
import { LecturerList } from "./lecturer-list";

const unavailableMessage = "Data dosen belum dapat diproses. Coba lagi.";

export type LecturerScreenActions = {
  create: (input: LecturerInput) => Promise<Result<LecturerDto>>;
  update: (id: UUID, changes: LecturerChanges) => Promise<Result<LecturerDto>>;
  remove: (id: UUID) => Promise<Result<{ id: UUID }>>;
};

type LecturerScreenProps = {
  actions: LecturerScreenActions;
  departments: string[];
  initialError?: string;
  initialLecturers: LecturerDto[];
  initialPage: { page: number; limit: number; total: number };
  initialSummary: { total: number; active: number };
};

function getDialogKey(dialog: LecturerDialogState): string {
  if (dialog.kind === "delete") return "delete";

  return dialog.kind + "-" + dialog.mode;
}

function findEditingLecturer(dialog: LecturerDialogState | null): LecturerDto | undefined {
  if (dialog?.kind === "form" && dialog.mode === "edit") return dialog.lecturer;

  return undefined;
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

function sortLecturers(lecturers: LecturerDto[]): LecturerDto[] {
  return [...lecturers].sort((left, right) => left.nip.localeCompare(right.nip));
}

export function LecturerScreen({
  actions,
  departments,
  initialError,
  initialLecturers,
  initialPage,
  initialSummary,
}: LecturerScreenProps): React.JSX.Element {
  const [optimisticLecturers, setOptimisticLecturers] = useState<{
    items: LecturerDto[];
    source: LecturerDto[];
  } | null>(null);

  const [dialog, setDialog] = useState<LecturerDialogState | null>(null);

  const [announcement, setAnnouncement] = useState("");
  const [pendingLecturerId, setPendingLecturerId] = useState<UUID | null>(null);

  const [{ search, department, page }, setListQuery] = useQueryStates(
    {
      search: parseAsString.withDefault(""),
      department: parseAsString.withDefault(""),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false, history: "replace" },
  );

  const availableDepartment = departments.includes(department) ? department : "";

  const lecturers =
    optimisticLecturers?.source === initialLecturers ? optimisticLecturers.items : initialLecturers;

  const pageCount = Math.max(1, Math.ceil(initialPage.total / initialPage.limit));
  const currentPage = Math.min(Math.max(page, 1), pageCount);

  useEffect(() => {
    if (department !== availableDepartment || page !== currentPage) {
      void setListQuery({ department: availableDepartment, page: currentPage });
    }
  }, [availableDepartment, currentPage, department, page, setListQuery]);

  async function saveLecturer(input: LecturerInput): Promise<void> {
    if (dialog?.kind !== "form") return;

    const savingDialog = dialog;
    const editingLecturer = findEditingLecturer(dialog);
    let result: Result<LecturerDto>;

    try {
      if (editingLecturer) {
        const changes: LecturerChanges = {
          nip: input.nip,
          name: input.name,
          department: input.department,
          active: input.active,
        };

        result = await actions.update(editingLecturer.id, changes);
      } else {
        result = await actions.create(input);
      }
    } catch {
      result = unavailable<LecturerDto>();
    }

    if (!result.ok) {
      setDialog((current) =>
        current === savingDialog ? { ...savingDialog, error: result.error.message } : current,
      );

      return;
    }

    setOptimisticLecturers((current) => {
      const currentItems = current?.source === initialLecturers ? current.items : initialLecturers;
      const otherLecturers = currentItems.filter((lecturer) => lecturer.id !== result.data.id);

      return {
        items: sortLecturers([...otherLecturers, result.data]),
        source: initialLecturers,
      };
    });
    setDialog(null);
    setAnnouncement(result.data.name + " berhasil disimpan.");
    void setListQuery({ search: result.data.nip, department: "", page: 1 });
  }

  async function confirmDelete(): Promise<void> {
    if (dialog?.kind !== "delete" || pendingLecturerId) return;

    const deletingDialog = dialog;
    setPendingLecturerId(deletingDialog.lecturer.id);

    try {
      const result = await actions.remove(deletingDialog.lecturer.id);

      if (!result.ok) {
        setDialog((current) =>
          current === deletingDialog ? { ...deletingDialog, error: result.error.message } : current,
        );

        return;
      }

      setOptimisticLecturers((current) => {
        const currentItems =
          current?.source === initialLecturers ? current.items : initialLecturers;

        return {
          items: currentItems.filter((lecturer) => lecturer.id !== deletingDialog.lecturer.id),
          source: initialLecturers,
        };
      });
      setDialog(null);
      setAnnouncement(deletingDialog.lecturer.name + " berhasil dihapus.");
    } catch {
      setDialog((current) =>
        current === deletingDialog ? { ...deletingDialog, error: unavailableMessage } : current,
      );
    } finally {
      setPendingLecturerId(null);
    }
  }

  return (
    <main className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Data master</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Dosen</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Kelola NIP, nama lengkap, departemen, dan status dosen FKG.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            href="/master-data/dosen/impor"
          >
            Impor dosen
          </Link>
          <button
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
            onClick={() => setDialog({ kind: "form", mode: "create" })}
            type="button"
          >
            <Plus aria-hidden="true" size={18} />
            Tambah dosen
          </button>
        </div>
      </header>

      <section aria-label="Ringkasan dosen" className="grid gap-4 sm:grid-cols-3">
        <article className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="grid size-11 place-items-center rounded-xl bg-teal-50 text-teal-800">
            <Users aria-hidden="true" size={21} />
          </span>
          <div>
            <p className="text-sm text-slate-600">Total dosen</p>
            <p className="text-2xl font-bold tabular-nums text-slate-950">{initialSummary.total}</p>
          </div>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-600">Dosen aktif</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">
            {initialSummary.active}
          </p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-600">Departemen</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">
            {departments.length}
          </p>
        </article>
      </section>

      {initialError ? (
        <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-5" role="alert">
          <p className="text-sm font-medium text-rose-800">{initialError}</p>
          <button
            className="min-h-10 rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800"
            onClick={() => window.location.reload()}
            type="button"
          >
            Coba lagi
          </button>
        </div>
      ) : (
        <LecturerList
          allCount={initialSummary.total}
          currentPage={currentPage}
          department={availableDepartment}
          departments={departments}
          lecturers={lecturers}
          onDelete={(lecturer) => setDialog({ kind: "delete", lecturer })}
          onDepartmentChange={(value) => void setListQuery({ department: value, page: 1 })}
          onEdit={(lecturer) => setDialog({ kind: "form", mode: "edit", lecturer })}
          onNextPage={() => void setListQuery({ page: Math.min(currentPage + 1, pageCount) })}
          onPreviousPage={() => void setListQuery({ page: Math.max(1, currentPage - 1) })}
          onSearchChange={(value) => void setListQuery({ search: value, page: 1 })}
          pageCount={pageCount}
          search={search}
          totalCount={initialPage.total}
          visibleLecturers={lecturers}
        />
      )}

      <p aria-live="polite" className="sr-only" role="status">
        {announcement}
      </p>

      {dialog ? (
        <LecturerDialog
          key={getDialogKey(dialog)}
          dialog={dialog}
          isPending={dialog.kind === "delete" && pendingLecturerId === dialog.lecturer.id}
          onClose={() => setDialog(null)}
          onConfirmDelete={confirmDelete}
          onSave={saveLecturer}
        />
      ) : null}
    </main>
  );
}
