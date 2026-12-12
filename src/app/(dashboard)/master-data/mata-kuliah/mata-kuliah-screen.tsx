"use client";

import { Plus, Search } from "lucide-react";
import { useState } from "react";
import type { Result } from "@/modules/shared";
import type {
  CourseChanges,
  CourseDto,
  CourseInput,
  ProgramDto,
  UUID,
} from "@/modules/master-data";
import {
  MasterDataHeader,
  masterDataCard,
  masterDataControl,
  masterDataFooter,
  masterDataPrimaryButton,
  masterDataSearchField,
  masterDataSearchInput,
  masterDataSecondaryButton,
  masterDataToolbar,
} from "../master-data-patterns";
import { MataKuliahDialog } from "./mata-kuliah-dialog";
import type { MataKuliahDialogState } from "./mata-kuliah-dialog";
import { MataKuliahList } from "./mata-kuliah-list";
import { MataKuliahLoading } from "./mata-kuliah-loading";

export type MataKuliahScreenProps = {
  initialCourses: CourseDto[];
  initialSearch?: string;
  programs: ProgramDto[];
  createCourse: (input: CourseInput) => Promise<Result<CourseDto>>;
  updateCourse: (id: UUID, changes: CourseChanges) => Promise<Result<CourseDto>>;
  removeCourse: (id: UUID) => Promise<Result<{ id: UUID }>>;
  isLoading?: boolean;
  loadError?: string | null;
};

function sortedCourses(courses: CourseDto[]): CourseDto[] {
  return [...courses].sort((left, right) => left.code.localeCompare(right.code));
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

function getDialogKey(dialog: MataKuliahDialogState): string {
  if (dialog.kind === "form") {
    return dialog.mode === "edit" ? `form-edit-${dialog.course.id}` : "form-create";
  }

  return `${dialog.kind}-${dialog.course.id}`;
}

export function MataKuliahScreen({
  initialCourses,
  initialSearch = "",
  programs,
  createCourse,
  updateCourse,
  removeCourse,
  isLoading = false,
  loadError = null,
}: MataKuliahScreenProps): React.JSX.Element {
  const [courses, setCourses] = useState(initialCourses);
  const [search, setSearch] = useState(initialSearch);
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

  async function saveCourse(input: CourseInput): Promise<Result<CourseDto>> {
    const editingCourse =
      dialog?.kind === "form" && dialog.mode === "edit" ? dialog.course : undefined;

    const result = editingCourse
      ? await updateCourse(editingCourse.id, input)
      : await createCourse(input);

    if (!result.ok) return result;

    const savedCourse = result.data;

    const activeServerSearch = initialSearch.trim().toLocaleLowerCase();

    if (activeServerSearch && !matchesCourseFilters(savedCourse, activeServerSearch, "")) {
      window.location.assign(`?search=${encodeURIComponent(savedCourse.code)}`);

      return result;
    }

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

    return result;
  }

  async function confirmDelete(id: UUID): Promise<Result<{ id: UUID }>> {
    const result = await removeCourse(id);

    if (result.ok) setCourses((current) => current.filter((course) => course.id !== id));

    return result;
  }

  if (isLoading) return <MataKuliahLoading />;

  const filtered = normalizedSearch !== "" || programFilter !== "";
  const resultCount = visibleCourses.length;

  return (
    <main className="space-y-[13px]">
      <MasterDataHeader
        action={
          <button
            className={masterDataPrimaryButton}
            disabled={Boolean(loadError)}
            onClick={openCreate}
            type="button"
          >
            <Plus aria-hidden="true" size={15} />
            Tambah mata kuliah
          </button>
        }
        description="Kelola kode unik mata kuliah dan program studi terkait."
        title="Mata Kuliah"
      />

      <div className={masterDataToolbar}>
        <form
          className="flex min-w-[205px] flex-1 gap-2 max-nav:basis-full"
          method="get"
          role="search"
        >
          <label className={masterDataSearchField}>
            <span className="sr-only">Cari kode atau nama mata kuliah</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-[#9aa7b4]"
              size={15}
            />
            <input
              autoComplete="off"
              className={masterDataSearchInput}
              id="course-search"
              name="search"
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Cari kode atau nama mata kuliah"
              type="search"
              value={search}
            />
          </label>
          <button
            className={`${masterDataSecondaryButton} min-h-10 shrink-0 px-3 text-[10px]`}
            type="submit"
          >
            Cari
          </button>
        </form>
        <select
          aria-label="Filter Program Studi"
          className={`${masterDataControl} min-w-[12rem]`}
          id="course-program-filter"
          onChange={(event) => setProgramFilter(event.currentTarget.value)}
          value={programFilter}
        >
          <option value="">Semua program studi</option>
          {programs.map((program) => (
            <option key={program.id} value={program.id}>
              {program.code} — {program.name}
            </option>
          ))}
        </select>
      </div>

      <section aria-label="Daftar mata kuliah" className={masterDataCard}>
        <MataKuliahList
          courses={visibleCourses}
          filtered={filtered}
          loadError={loadError}
          onDetails={(course) => setDialog({ kind: "details", course })}
          onEdit={openEdit}
          onRemove={(course) => setDialog({ kind: "delete", course })}
          programs={programs}
        />

        {!loadError ? (
          <footer className={masterDataFooter}>
            <p>{resultCount} mata kuliah ditemukan</p>
          </footer>
        ) : null}
      </section>

      {dialog ? (
        <MataKuliahDialog
          dialog={dialog}
          key={getDialogKey(dialog)}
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
