"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import type { CourseDto, CourseInput, ProgramDto, UUID } from "@/modules/master-data";
import { MataKuliahDialog } from "./mata-kuliah-dialog";
import type { MataKuliahDialogState } from "./mata-kuliah-dialog";
import { MataKuliahList } from "./mata-kuliah-list";
import { MataKuliahLoading } from "./mata-kuliah-loading";

export type MataKuliahScreenProps = {
  initialCourses: CourseDto[];
  programs: ProgramDto[];
  referencedCourseIds?: UUID[];
  isLoading?: boolean;
  loadError?: string | null;
};

function sortedCourses(courses: CourseDto[]): CourseDto[] {
  return [...courses].sort((left, right) => left.code.localeCompare(right.code));
}

function hasDuplicateCourseCode(
  courses: CourseDto[],
  code: string,
  excludedCourseId?: UUID,
): boolean {
  return courses.some((candidate) => candidate.code === code && candidate.id !== excludedCourseId);
}

function matchesCourseFilters(
  course: CourseDto,
  normalizedSearch: string,
  programFilter: string,
): boolean {
  const matchesSearch = `${course.code} ${course.name}`
    .toLocaleLowerCase()
    .includes(normalizedSearch);

  const matchesProgram = programFilter === "" || course.programId === programFilter;

  return matchesSearch && matchesProgram;
}

function validateCourseInput(
  courses: CourseDto[],
  programs: ProgramDto[],
  input: CourseInput,
  editingCourseId?: UUID,
): Result<void> {
  if (hasDuplicateCourseCode(courses, input.code, editingCourseId)) {
    return failure("CONFLICT", "Kode mata kuliah sudah digunakan.");
  }

  if (!programs.some((program) => program.id === input.programId)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Periksa kembali data yang diisi.",
        issues: [{ field: "programId", message: "Program studi tidak ditemukan." }],
      },
    };
  }

  return success(undefined);
}

function createSavedCourse(input: CourseInput, editingCourse?: CourseDto): CourseDto {
  const timestamp = new Date().toISOString();

  return {
    id: editingCourse?.id ?? crypto.randomUUID(),
    createdAt: editingCourse?.createdAt ?? timestamp,
    updatedAt: timestamp,
    ...input,
  };
}

function getDialogKey(dialog: MataKuliahDialogState): string {
  if (dialog.kind === "form") {
    return dialog.mode === "edit" ? `form-edit-${dialog.course.id}` : "form-create";
  }

  return `${dialog.kind}-${dialog.course.id}`;
}

export function MataKuliahScreen({
  initialCourses,
  programs,
  referencedCourseIds = [],
  isLoading = false,
  loadError = null,
}: MataKuliahScreenProps): React.JSX.Element {
  const [courses, setCourses] = useState(initialCourses);
  const [search, setSearch] = useState("");
  const [programFilter, setProgramFilter] = useState("");
  const [dialog, setDialog] = useState<MataKuliahDialogState | null>(null);

  const normalizedSearch = search.trim().toLocaleLowerCase();

  const visibleCourses = sortedCourses(courses).filter((course) =>
    matchesCourseFilters(course, normalizedSearch, programFilter),
  );

  function openCreate(): void {
    setDialog({ kind: "form", mode: "create" });
  }

  function openEdit(course: CourseDto): void {
    setDialog({ kind: "form", mode: "edit", course });
  }

  function saveCourse(input: CourseInput): Promise<Result<CourseDto>> {
    const editingCourse =
      dialog?.kind === "form" && dialog.mode === "edit" ? dialog.course : undefined;

    const validation = validateCourseInput(courses, programs, input, editingCourse?.id);

    if (!validation.ok) return Promise.resolve(validation);

    const savedCourse = createSavedCourse(input, editingCourse);

    if (!matchesCourseFilters(savedCourse, normalizedSearch, programFilter)) {
      setSearch("");
      setProgramFilter("");
    }

    const submittedDialog = dialog;

    setCourses((current) =>
      sortedCourses([
        ...current.filter((candidate) => candidate.id !== savedCourse.id),
        savedCourse,
      ]),
    );
    setDialog((current) => (current === submittedDialog ? null : current));

    return Promise.resolve(success(savedCourse));
  }

  function confirmDelete(id: UUID): Promise<Result<{ id: UUID }>> {
    if (referencedCourseIds.includes(id)) {
      return Promise.resolve(failure("MASTER_IN_USE", "Mata kuliah masih digunakan oleh kelas."));
    }

    setCourses((current) => current.filter((course) => course.id !== id));

    return Promise.resolve(success({ id }));
  }

  if (isLoading) return <MataKuliahLoading />;

  const filtered = normalizedSearch !== "" || programFilter !== "";
  const resultCount = visibleCourses.length;

  return (
    <main className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Data master</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Mata Kuliah</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Kelola kode, nama, dan Program Studi untuk setiap mata kuliah.
          </p>
        </div>
        <button
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={openCreate}
          type="button"
        >
          <Plus aria-hidden="true" size={18} />
          Tambah mata kuliah
        </button>
      </header>

      <section
        aria-label="Daftar mata kuliah"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Daftar mata kuliah</h2>
              {!loadError ? (
                <p className="mt-1 text-sm text-slate-600">{resultCount} mata kuliah ditemukan</p>
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-[minmax(15rem,1fr)_minmax(12rem,0.8fr)]">
              <div>
                <label className="sr-only" htmlFor="course-search">
                  Cari kode atau nama mata kuliah
                </label>
                <input
                  autoComplete="off"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10"
                  id="course-search"
                  onChange={(event) => setSearch(event.currentTarget.value)}
                  placeholder="Cari kode atau nama mata kuliah"
                  type="search"
                  value={search}
                />
              </div>
              <div>
                <label className="sr-only" htmlFor="course-program-filter">
                  Filter Program Studi
                </label>
                <select
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10"
                  id="course-program-filter"
                  onChange={(event) => setProgramFilter(event.currentTarget.value)}
                  value={programFilter}
                >
                  <option value="">Semua Program Studi</option>
                  {programs.map((program) => (
                    <option key={program.id} value={program.id}>
                      {program.code} — {program.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        <MataKuliahList
          courses={visibleCourses}
          filtered={filtered}
          loadError={loadError}
          onDetails={(course) => setDialog({ kind: "details", course })}
          onEdit={openEdit}
          onRemove={(course) => setDialog({ kind: "delete", course })}
          programs={programs}
        />
      </section>

      {dialog ? (
        <MataKuliahDialog
          key={getDialogKey(dialog)}
          dialog={dialog}
          onClose={() => setDialog(null)}
          onConfirmDelete={confirmDelete}
          onEdit={openEdit}
          onSave={saveCourse}
          programs={programs}
        />
      ) : null}
    </main>
  );
}
