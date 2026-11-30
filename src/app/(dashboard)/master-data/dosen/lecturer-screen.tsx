"use client";

import { Plus, Users } from "lucide-react";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useEffect, useMemo, useState } from "react";
import type { LecturerDto, LecturerInput } from "@/modules/master-data";
import { assignedLecturerIds } from "./lecturer-fixtures";
import { LecturerDialog } from "./lecturer-dialog";
import type { LecturerDialogState } from "./lecturer-dialog";
import { LecturerList } from "./lecturer-list";

const duplicateNipMessage = "NIP sudah digunakan dosen lain. NIP harus unik.";
const deleteBlockedMessage = "Dosen masih ditugaskan dan tidak dapat dihapus.";
const pageSize = 10;

export type LecturerScreenProps = {
  initialLecturers: LecturerDto[];
};

function getDialogKey(dialog: LecturerDialogState): string {
  if (dialog.kind === "delete") return dialog.kind;

  return `${dialog.kind}-${dialog.mode}`;
}

function findEditingLecturer(dialog: LecturerDialogState | null): LecturerDto | undefined {
  if (dialog?.kind === "form" && dialog.mode === "edit") return dialog.lecturer;

  return undefined;
}

function hasDuplicateNip(
  lecturers: LecturerDto[],
  nip: string,
  editingLecturer: LecturerDto | undefined,
): boolean {
  return lecturers.some((lecturer) => lecturer.nip === nip && lecturer.id !== editingLecturer?.id);
}

function makeSavedLecturer(input: LecturerInput, existing?: LecturerDto): LecturerDto {
  const now = new Date().toISOString();

  return {
    id: existing?.id ?? crypto.randomUUID(),
    ...input,
    active: input.active ?? true,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

export function LecturerScreen({ initialLecturers }: LecturerScreenProps): React.JSX.Element {
  const [lecturers, setLecturers] = useState<LecturerDto[]>(initialLecturers);

  const [{ search, department, page }, setListQuery] = useQueryStates({
    search: parseAsString.withDefault(""),
    department: parseAsString.withDefault(""),
    page: parseAsInteger.withDefault(1),
  });

  const [dialog, setDialog] = useState<LecturerDialogState | null>(null);

  const departments = useMemo(
    () => [...new Set(lecturers.map((lecturer) => lecturer.department))].sort(),
    [lecturers],
  );

  const availableDepartment = departments.includes(department) ? department : "";

  const filteredLecturers = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("id-ID");

    return lecturers.filter((lecturer) => {
      const searchableText = `${lecturer.nip} ${lecturer.name} ${lecturer.department}`;
      const matchesSearch = searchableText.toLocaleLowerCase("id-ID").includes(normalizedSearch);

      return matchesSearch && (!availableDepartment || lecturer.department === availableDepartment);
    });
  }, [availableDepartment, lecturers, search]);

  const pageCount = Math.max(1, Math.ceil(filteredLecturers.length / pageSize));
  const currentPage = Math.min(Math.max(page, 1), pageCount);

  const visibleLecturers = filteredLecturers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const activeCount = lecturers.filter((lecturer) => lecturer.active).length;

  useEffect(() => {
    if (page !== currentPage || department !== availableDepartment) {
      void setListQuery({ department: availableDepartment, page: currentPage });
    }
  }, [availableDepartment, currentPage, department, page, setListQuery]);

  function openEdit(lecturer: LecturerDto): void {
    setDialog({ kind: "form", mode: "edit", lecturer });
  }

  function saveLecturer(input: LecturerInput): void {
    const editingLecturer = findEditingLecturer(dialog);

    if (hasDuplicateNip(lecturers, input.nip, editingLecturer)) {
      if (dialog?.kind === "form") setDialog({ ...dialog, error: duplicateNipMessage });

      return;
    }

    const savedLecturer = makeSavedLecturer(input, editingLecturer);
    setLecturers((current) => {
      const otherLecturers = current.filter((lecturer) => lecturer.id !== savedLecturer.id);

      return [...otherLecturers, savedLecturer].sort((left, right) =>
        left.nip.localeCompare(right.nip),
      );
    });
    void setListQuery({ search: "", department: "", page: 1 });
    setDialog(null);
  }

  function confirmDelete(): void {
    if (dialog?.kind !== "delete") return;

    if (assignedLecturerIds.has(dialog.lecturer.id)) {
      setDialog({ ...dialog, error: deleteBlockedMessage });

      return;
    }

    setLecturers((current) => current.filter((lecturer) => lecturer.id !== dialog.lecturer.id));
    setDialog(null);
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
          <p className="mt-2 text-xs text-slate-500">
            Mode demo. Data contoh dan perubahan di halaman ini tidak tersimpan setelah dimuat
            ulang.
          </p>
        </div>
        <button
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={() => setDialog({ kind: "form", mode: "create" })}
          type="button"
        >
          <Plus aria-hidden="true" size={18} />
          Tambah dosen
        </button>
      </header>

      <section aria-label="Ringkasan dosen" className="grid gap-4 sm:grid-cols-3">
        <article className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="grid size-11 place-items-center rounded-xl bg-teal-50 text-teal-800">
            <Users aria-hidden="true" size={21} />
          </span>
          <div>
            <p className="text-sm text-slate-600">Total dosen</p>
            <p className="text-2xl font-bold tabular-nums text-slate-950">{lecturers.length}</p>
          </div>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-600">Dosen aktif</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">{activeCount}</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-600">Departemen</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">
            {departments.length}
          </p>
        </article>
      </section>

      <LecturerList
        currentPage={currentPage}
        department={availableDepartment}
        departments={departments}
        lecturers={filteredLecturers}
        onDelete={(lecturer) => setDialog({ kind: "delete", lecturer })}
        onDepartmentChange={(value) => void setListQuery({ department: value, page: 1 })}
        onEdit={openEdit}
        onNextPage={() => void setListQuery({ page: Math.min(currentPage + 1, pageCount) })}
        onPreviousPage={() => void setListQuery({ page: Math.max(1, currentPage - 1) })}
        onSearchChange={(value) => void setListQuery({ search: value, page: 1 })}
        pageCount={pageCount}
        search={search}
        totalCount={lecturers.length}
        visibleLecturers={visibleLecturers}
      />
      {dialog ? (
        <LecturerDialog
          key={getDialogKey(dialog)}
          dialog={dialog}
          onClose={() => setDialog(null)}
          onConfirmDelete={confirmDelete}
          onSave={saveLecturer}
        />
      ) : null}
    </main>
  );
}
