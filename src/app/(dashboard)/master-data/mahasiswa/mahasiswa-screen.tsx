"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import type { ProgramDto, StudentDto, StudentInput, UUID } from "@/modules/master-data";
import { MahasiswaDialog } from "./mahasiswa-dialog";
import type { MahasiswaDialogState } from "./mahasiswa-dialog";
import { MahasiswaLoading } from "./mahasiswa-loading";
import { MahasiswaList } from "./mahasiswa-list";

export type MahasiswaScreenProps = {
  initialStudents: StudentDto[];
  programs: ProgramDto[];
  referencedStudentIds?: UUID[];
  isLoading?: boolean;
  loadError?: string | null;
};

function sortedStudents(students: StudentDto[]): StudentDto[] {
  return [...students].sort((left, right) => left.nim.localeCompare(right.nim));
}

function createStudent(input: StudentInput, existingStudent?: StudentDto): StudentDto {
  const timestamp = new Date().toISOString();

  return {
    id: existingStudent?.id ?? crypto.randomUUID(),
    createdAt: existingStudent?.createdAt ?? timestamp,
    updatedAt: timestamp,
    nim: input.nim,
    name: input.name,
    cohortYear: input.cohortYear,
    programId: input.programId,
    status: input.status ?? "aktif",
    email: input.email ?? null,
    phone: input.phone ?? null,
  };
}

function dialogKey(dialog: MahasiswaDialogState): string {
  if (dialog.kind === "delete") return `delete-${dialog.student.id}`;

  return dialog.mode === "create" ? "create" : `edit-${dialog.student.id}`;
}

export function MahasiswaScreen({
  initialStudents,
  programs,
  referencedStudentIds = [],
  isLoading = false,
  loadError = null,
}: MahasiswaScreenProps): React.JSX.Element {
  const [students, setStudents] = useState(initialStudents);
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<MahasiswaDialogState | null>(null);

  const query = search.trim().toLocaleLowerCase("id");

  const visibleStudents = sortedStudents(students).filter((student) =>
    `${student.nim} ${student.name}`.toLocaleLowerCase("id").includes(query),
  );

  function saveStudent(input: StudentInput): Promise<Result<StudentDto>> {
    const editingStudent =
      dialog?.kind === "form" && dialog.mode === "edit" ? dialog.student : undefined;

    if (
      students.some((student) => student.nim === input.nim && student.id !== editingStudent?.id)
    ) {
      return Promise.resolve(failure("CONFLICT", "NIM sudah digunakan mahasiswa lain."));
    }

    const student = createStudent(input, editingStudent);

    if (!`${student.nim} ${student.name}`.toLocaleLowerCase("id").includes(query)) {
      setSearch("");
    }

    setStudents((current) =>
      sortedStudents([...current.filter((candidate) => candidate.id !== student.id), student]),
    );
    setDialog(null);

    return Promise.resolve(success(student));
  }

  function confirmDelete(id: UUID): Promise<Result<{ id: UUID }>> {
    if (referencedStudentIds.includes(id)) {
      return Promise.resolve(
        failure("MASTER_IN_USE", "Mahasiswa sudah terdaftar pada kelas dan tidak dapat dihapus."),
      );
    }

    setStudents((current) => current.filter((student) => student.id !== id));
    setDialog(null);

    return Promise.resolve(success({ id }));
  }

  if (isLoading) return <MahasiswaLoading />;

  return (
    <main className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Data master</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Mahasiswa</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Kelola NIM, nama, angkatan, Program Studi, dan status mahasiswa.
          </p>
        </div>
        <button
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={() => setDialog({ kind: "form", mode: "create" })}
          type="button"
        >
          <Plus aria-hidden="true" size={18} />
          Tambah mahasiswa
        </button>
      </header>

      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        Mode demo. Data di bawah ini adalah contoh, dan perubahan hilang saat halaman dimuat ulang.
      </p>

      <section
        aria-label="Daftar mahasiswa"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Daftar mahasiswa</h2>
            {!loadError ? (
              <p className="mt-1 text-sm text-slate-600">
                {visibleStudents.length} mahasiswa ditemukan
              </p>
            ) : null}
          </div>
          <div className="w-full sm:max-w-sm">
            <label className="sr-only" htmlFor="student-search">
              Cari NIM atau nama mahasiswa
            </label>
            <input
              autoComplete="off"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10"
              id="student-search"
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Cari NIM atau nama mahasiswa"
              type="search"
              value={search}
            />
          </div>
        </div>

        <MahasiswaList
          students={visibleStudents}
          programs={programs}
          filtered={query !== ""}
          loadError={loadError}
          onEdit={(student) => setDialog({ kind: "form", mode: "edit", student })}
          onRemove={(student) => setDialog({ kind: "delete", student })}
        />
      </section>

      {dialog ? (
        <MahasiswaDialog
          key={dialogKey(dialog)}
          dialog={dialog}
          onClose={() => setDialog(null)}
          onSave={saveStudent}
          onConfirmDelete={confirmDelete}
          programs={programs}
        />
      ) : null}
    </main>
  );
}
