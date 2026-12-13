"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Search, Upload } from "lucide-react";
import { useState } from "react";
import type {
  ProgramDto,
  StudentChanges,
  StudentDto,
  StudentInput,
  UUID,
} from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import {
  MasterDataHeader,
  masterDataCard,
  masterDataControl,
  masterDataFooter,
  masterDataPageButton,
  masterDataPrimaryButton,
  masterDataSearchField,
  masterDataSearchInput,
  masterDataSecondaryButton,
  masterDataToolbar,
} from "../master-data-patterns";
import { MahasiswaDialog } from "./mahasiswa-dialog";
import type { MahasiswaDialogState } from "./mahasiswa-dialog";
import { MahasiswaList } from "./mahasiswa-list";
import { studentStatusOptions } from "./mahasiswa-status";

const studentPagePath = "/master-data/mahasiswa";

export type MahasiswaScreenProps = {
  initialProgramId: string;
  initialSearch: string;
  initialStatus: "" | StudentDto["status"];
  initialStudents: StudentDto[];
  limit: number;
  page: number;
  programs: ProgramDto[];
  total: number;
  onCreate: (input: StudentInput) => Promise<Result<StudentDto>>;
  onUpdate: (id: UUID, changes: StudentChanges) => Promise<Result<StudentDto>>;
  onRemove: (id: UUID) => Promise<Result<{ id: UUID }>>;
};

function dialogKey(dialog: MahasiswaDialogState): string {
  if (dialog.kind === "delete") return `delete-${dialog.student.id}`;

  return dialog.mode === "create" ? "create" : `edit-${dialog.student.id}`;
}

function pageHref(
  filters: { programId: string; search: string; status: string },
  page: number,
): string {
  const parameters = new URLSearchParams();

  if (filters.search) parameters.set("search", filters.search);

  if (filters.programId) parameters.set("programId", filters.programId);

  if (filters.status) parameters.set("status", filters.status);

  if (page > 1) parameters.set("page", String(page));

  const query = parameters.toString();

  return query ? `${studentPagePath}?${query}` : studentPagePath;
}

export function MahasiswaScreen({
  initialProgramId,
  initialSearch,
  initialStatus,
  initialStudents,
  limit,
  page,
  programs,
  total,
  onCreate,
  onUpdate,
  onRemove,
}: MahasiswaScreenProps): React.JSX.Element {
  const [search, setSearch] = useState(initialSearch);
  const [dialog, setDialog] = useState<MahasiswaDialogState | null>(null);
  const lastPage = Math.max(1, Math.ceil(total / limit));
  const firstVisibleRow = total === 0 ? 0 : (page - 1) * limit + 1;
  const lastVisibleRow = Math.min(page * limit, total);
  const filters = { programId: initialProgramId, search: initialSearch, status: initialStatus };
  const filtered = initialSearch !== "" || initialProgramId !== "" || initialStatus !== "";

  async function saveStudent(input: StudentInput): Promise<Result<StudentDto>> {
    const editingStudent =
      dialog?.kind === "form" && dialog.mode === "edit" ? dialog.student : undefined;

    const result = editingStudent
      ? await onUpdate(editingStudent.id, input)
      : await onCreate(input);

    if (result.ok) {
      setDialog(null);

      const savedStudent = result.data;
      const outsideProgram = initialProgramId !== "" && initialProgramId !== savedStudent.programId;
      const outsideStatus = initialStatus !== "" && initialStatus !== savedStudent.status;

      if (outsideProgram || outsideStatus) {
        window.location.replace(
          pageHref({ programId: "", search: savedStudent.nim, status: "" }, 1),
        );
      }
    }

    return result;
  }

  async function confirmDelete(id: UUID): Promise<Result<{ id: UUID }>> {
    const result = await onRemove(id);

    if (result.ok) setDialog(null);

    return result;
  }

  function submitFilter(event: React.ChangeEvent<HTMLSelectElement>): void {
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <main className="space-y-[13px]">
      <MasterDataHeader
        action={
          <>
            <Link className={masterDataSecondaryButton} href={`${studentPagePath}/impor`}>
              <Upload aria-hidden="true" size={15} />
              Impor mahasiswa
            </Link>
            <button
              className={masterDataPrimaryButton}
              onClick={() => setDialog({ kind: "form", mode: "create" })}
              type="button"
            >
              <Plus aria-hidden="true" size={15} />
              Tambah mahasiswa
            </button>
          </>
        }
        description="Kelola NIM, nama, angkatan, Program Studi, dan status mahasiswa."
        title="Mahasiswa"
      />

      <form action={studentPagePath} className={masterDataToolbar} method="get">
        <label className={`${masterDataSearchField} max-[980px]:basis-full`}>
          <span className="sr-only">Cari NIM atau nama mahasiswa</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-[#9aa7b4]"
            size={15}
          />
          <input
            aria-label="Cari NIM atau nama mahasiswa"
            autoComplete="off"
            className={masterDataSearchInput}
            maxLength={255}
            name="search"
            onChange={(event) => setSearch(event.currentTarget.value)}
            placeholder="Cari NIM atau nama mahasiswa"
            type="search"
            value={search}
          />
        </label>
        <select
          aria-label="Filter program studi"
          className={`${masterDataControl} w-full min-[761px]:w-[13rem]`}
          defaultValue={initialProgramId}
          name="programId"
          onChange={submitFilter}
        >
          <option value="">Semua program studi</option>
          {programs.map((program) => (
            <option key={program.id} value={program.id}>
              {program.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter status"
          className={`${masterDataControl} w-full min-[761px]:w-[10rem]`}
          defaultValue={initialStatus}
          name="status"
          onChange={submitFilter}
        >
          <option value="">Semua status</option>
          {studentStatusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button className={masterDataSecondaryButton} type="submit">
          Cari
        </button>
      </form>

      <section aria-label="Daftar mahasiswa" className={masterDataCard}>
        <MahasiswaList
          filtered={filtered}
          onEdit={(student) => setDialog({ kind: "form", mode: "edit", student })}
          onRemove={(student) => setDialog({ kind: "delete", student })}
          programs={programs}
          students={initialStudents}
        />

        {total > 0 ? (
          <footer className={masterDataFooter}>
            <p aria-live="polite">
              Menampilkan {firstVisibleRow}–{lastVisibleRow} dari {total} mahasiswa
            </p>
            <div className="flex items-center gap-2">
              <span className="tabular-nums">
                Halaman {page} dari {lastPage}
              </span>
              <Link
                aria-disabled={page <= 1}
                aria-label="Halaman sebelumnya"
                className={`${masterDataPageButton} ${page <= 1 ? "pointer-events-none opacity-50" : ""}`}
                href={pageHref(filters, Math.max(1, page - 1))}
                tabIndex={page <= 1 ? -1 : undefined}
              >
                <ChevronLeft aria-hidden="true" size={15} />
              </Link>
              <Link
                aria-disabled={page >= lastPage}
                aria-label="Halaman berikutnya"
                className={`${masterDataPageButton} ${page >= lastPage ? "pointer-events-none opacity-50" : ""}`}
                href={pageHref(filters, Math.min(lastPage, page + 1))}
                tabIndex={page >= lastPage ? -1 : undefined}
              >
                <ChevronRight aria-hidden="true" size={15} />
              </Link>
            </div>
          </footer>
        ) : null}
      </section>

      {dialog ? (
        <MahasiswaDialog
          dialog={dialog}
          key={dialogKey(dialog)}
          onClose={() => setDialog(null)}
          onConfirmDelete={confirmDelete}
          onSave={saveStudent}
          programs={programs}
        />
      ) : null}
    </main>
  );
}
