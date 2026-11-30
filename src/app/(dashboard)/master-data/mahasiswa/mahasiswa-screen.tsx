"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useState } from "react";
import type {
  ProgramDto,
  StudentChanges,
  StudentDto,
  StudentInput,
  UUID,
} from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { MahasiswaDialog } from "./mahasiswa-dialog";
import type { MahasiswaDialogState } from "./mahasiswa-dialog";
import { MahasiswaList } from "./mahasiswa-list";

const studentPagePath = "/master-data/mahasiswa";

export type MahasiswaScreenProps = {
  initialSearch: string;
  initialStudents: StudentDto[];
  limit: number;
  page: number;
  programs: ProgramDto[];
  total: number;
  onCreate: (input: StudentInput) => Promise<Result<StudentDto>>;
  onUpdate: (id: UUID, changes: StudentChanges) => Promise<Result<StudentDto>>;
  onRemove: (id: UUID) => Promise<Result<{ id: UUID }>>;
};

function sortedStudents(students: StudentDto[]): StudentDto[] {
  return [...students].sort((left, right) => left.nim.localeCompare(right.nim));
}

function matchesSearch(student: StudentDto, search: string): boolean {
  const query = search.trim().toLocaleLowerCase("id");

  return `${student.nim} ${student.name}`.toLocaleLowerCase("id").includes(query);
}

function dialogKey(dialog: MahasiswaDialogState): string {
  if (dialog.kind === "delete") return `delete-${dialog.student.id}`;

  return dialog.mode === "create" ? "create" : `edit-${dialog.student.id}`;
}

function pageHref(search: string, page: number): string {
  const parameters = new URLSearchParams();

  if (search) parameters.set("search", search);

  if (page > 1) parameters.set("page", String(page));

  const query = parameters.toString();

  return query ? `${studentPagePath}?${query}` : studentPagePath;
}

export function MahasiswaScreen({
  initialSearch,
  initialStudents,
  limit,
  page,
  programs,
  total,
  onCreate,
  onUpdate,
  onRemove,
}: MahasiswaScreenProps): React.JSX.Element {
  const [students, setStudents] = useState(initialStudents);
  const [studentCount, setStudentCount] = useState(total);
  const [search, setSearch] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [dialog, setDialog] = useState<MahasiswaDialogState | null>(null);
  const lastPage = Math.max(1, Math.ceil(studentCount / limit));
  const firstVisibleRow = studentCount === 0 ? 0 : (page - 1) * limit + 1;
  const lastVisibleRow = Math.min(page * limit, studentCount);

  async function saveStudent(input: StudentInput): Promise<Result<StudentDto>> {
    const editingStudent =
      dialog?.kind === "form" && dialog.mode === "edit" ? dialog.student : undefined;

    const result = editingStudent
      ? await onUpdate(editingStudent.id, input)
      : await onCreate(input);

    if (!result.ok) return result;

    const savedStudent = result.data;
    const wasListed = editingStudent ? matchesSearch(editingStudent, appliedSearch) : false;
    const isListed = matchesSearch(savedStudent, appliedSearch);

    setStudents((current) =>
      sortedStudents([
        ...current.filter((candidate) => candidate.id !== savedStudent.id),
        savedStudent,
      ]),
    );

    if (!editingStudent) {
      setStudentCount(1);
      setSearch(savedStudent.nim);
      setAppliedSearch(savedStudent.nim);
    } else if (wasListed !== isListed) {
      if (!isListed) {
        setStudentCount(1);
        setSearch(savedStudent.nim);
        setAppliedSearch(savedStudent.nim);
      } else {
        setStudentCount((current) => current + 1);
      }
    }

    setDialog(null);

    return result;
  }

  async function confirmDelete(id: UUID): Promise<Result<{ id: UUID }>> {
    const result = await onRemove(id);

    if (result.ok) {
      setStudents((current) => current.filter((student) => student.id !== id));
      setStudentCount((current) => Math.max(0, current - 1));
      setDialog(null);
    }

    return result;
  }

  const visibleStudents = sortedStudents(students).filter((student) =>
    matchesSearch(student, appliedSearch),
  );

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

      <section
        aria-label="Daftar mahasiswa"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Daftar mahasiswa</h2>
            <p className="mt-1 text-sm text-slate-600">{studentCount} mahasiswa ditemukan</p>
          </div>
          <form action={studentPagePath} className="flex w-full gap-2 sm:max-w-sm" method="get">
            <label className="sr-only" htmlFor="student-search">
              Cari NIM atau nama mahasiswa
            </label>
            <input
              autoComplete="off"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10"
              id="student-search"
              maxLength={255}
              name="search"
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Cari NIM atau nama mahasiswa"
              type="search"
              value={search}
            />
            <button
              className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              type="submit"
            >
              Cari
            </button>
          </form>
        </div>

        <MahasiswaList
          students={visibleStudents}
          programs={programs}
          filtered={appliedSearch !== ""}
          onEdit={(student) => setDialog({ kind: "form", mode: "edit", student })}
          onRemove={(student) => setDialog({ kind: "delete", student })}
        />

        <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            Menampilkan {firstVisibleRow}–{lastVisibleRow} dari {studentCount} mahasiswa
          </p>
          {lastPage > 1 ? (
            <nav aria-label="Paginasi mahasiswa" className="flex items-center gap-3">
              {page > 1 ? (
                <Link
                  className="rounded-lg px-2 py-1 font-semibold text-teal-800 hover:bg-teal-50"
                  href={pageHref(initialSearch, page - 1)}
                >
                  Sebelumnya
                </Link>
              ) : null}
              <span>
                Halaman {page} dari {lastPage}
              </span>
              {page < lastPage ? (
                <Link
                  className="rounded-lg px-2 py-1 font-semibold text-teal-800 hover:bg-teal-50"
                  href={pageHref(initialSearch, page + 1)}
                >
                  Berikutnya
                </Link>
              ) : null}
            </nav>
          ) : null}
        </footer>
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
