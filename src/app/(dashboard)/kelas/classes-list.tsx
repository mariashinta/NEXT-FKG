import Link from "next/link";
import { BookOpen, Plus, SearchX } from "lucide-react";
import type { ClassContext } from "@/modules/classes";
import type { ProgramDto, SemesterDto } from "@/modules/master-data";
import { ClassFiltersForm } from "./class-list-filters";
import type { ClassListFilters } from "./class-list-filters";
import {
  ClassPageHeader,
  classCard,
  classFooter,
  classPrimaryButton,
  classSmallButton,
  classTableCell,
  classTableHeadCell,
  classTableRow,
} from "./class-patterns";

type ClassesHeaderProps = {
  disabled?: boolean;
  onCreate: () => void;
};

export function ClassesHeader({
  disabled = false,
  onCreate,
}: ClassesHeaderProps): React.JSX.Element {
  return (
    <ClassPageHeader
      action={
        <button className={classPrimaryButton} disabled={disabled} onClick={onCreate} type="button">
          <Plus aria-hidden="true" size={15} />
          Tambah kelas
        </button>
      }
      description="Kelola kelas dengan nama otomatis dari jenjang, kode program studi, dan tahun angkatan."
      eyebrow="Akademik / kelas aktif"
      title="Manajemen Kelas"
    />
  );
}

function EmptyClasses({ filtered }: { filtered: boolean }): React.JSX.Element {
  const Icon = filtered ? SearchX : BookOpen;

  return (
    <div className="px-5 py-10 text-center">
      <div
        aria-hidden="true"
        className="mx-auto grid size-[42px] place-items-center rounded-[13px] bg-[#edf3f7] text-[#7890a4]"
      >
        <Icon size={20} />
      </div>
      <h2 className="mt-3 font-heading text-[13px] font-bold text-ink">
        {filtered ? "Tidak ada kelas yang sesuai dengan penyaring." : "Belum ada kelas."}
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-[10px] leading-5 text-muted">
        {filtered
          ? "Ubah semester atau Program Studi untuk melihat kelas lainnya."
          : "Tambahkan kelas untuk mulai mengelola informasi perkuliahan."}
      </p>
    </div>
  );
}

type ClassTableProps = {
  classes: ClassContext[];
  onEdit: (classItem: ClassContext) => void;
};

function ClassTable({ classes, onEdit }: ClassTableProps): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] border-collapse whitespace-nowrap text-left">
        <caption className="sr-only">Daftar kelas</caption>
        <thead>
          <tr>
            <th className={classTableHeadCell} scope="col">
              Nama kelas &amp; angkatan
            </th>
            <th className={classTableHeadCell} scope="col">
              Mata kuliah
            </th>
            <th className={classTableHeadCell} scope="col">
              Program studi
            </th>
            <th className={classTableHeadCell} scope="col">
              PJMK
            </th>
            <th className={classTableHeadCell} scope="col">
              Peserta
            </th>
            <th className={classTableHeadCell} scope="col">
              Semester
            </th>
            <th className={`${classTableHeadCell} text-right`} scope="col">
              Aksi
            </th>
          </tr>
        </thead>
        <tbody>
          {classes.map((classItem) => (
            <tr className={classTableRow} key={classItem.id}>
              <th className={`${classTableCell} font-bold whitespace-normal text-navy`} scope="row">
                {classItem.name}
              </th>
              <td className={`${classTableCell} whitespace-normal`}>
                {classItem.course.code} — {classItem.course.name}
              </td>
              <td className={`${classTableCell} whitespace-normal`}>
                <span className="font-semibold text-[#506477]">{classItem.program.code}</span>
                <span className="mt-0.5 block text-[10px] leading-4 text-muted">
                  {classItem.program.name}
                </span>
              </td>
              <td className={`${classTableCell} whitespace-normal`}>
                {classItem.pjmk ? (
                  classItem.pjmk.lecturer.name
                ) : (
                  <span className="text-muted">Belum ditetapkan</span>
                )}
              </td>
              <td className={classTableCell} title="Peserta aktif">
                {classItem.activeStudentCount}
              </td>
              <td className={classTableCell}>
                {classItem.semester.term} {classItem.semester.startYear}/
                {classItem.semester.endYear}
              </td>
              <td className={classTableCell}>
                <div className="flex justify-end gap-1.5">
                  <Link className={classSmallButton} href={`/kelas/${classItem.id}`}>
                    Rincian
                  </Link>
                  <button
                    className={classSmallButton}
                    onClick={() => onEdit(classItem)}
                    type="button"
                  >
                    Ubah
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type PaginationInfo = {
  page: number;
  limit: number;
  total: number;
};

type ClassListProps = {
  classes: ClassContext[];
  loadError: string | null;
  onEdit: (classItem: ClassContext) => void;
  filters?: ClassListFilters;
  filterSemesters?: SemesterDto[];
  filterPrograms?: ProgramDto[];
  pagination?: PaginationInfo | null;
};

function ClassListBody({
  classes,
  filters,
  loadError,
  onEdit,
}: {
  classes: ClassContext[];
  filters: ClassListFilters;
  loadError: string | null;
  onEdit: (classItem: ClassContext) => void;
}): React.JSX.Element {
  if (loadError) {
    return (
      <div className="p-3">
        <p
          className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium leading-[1.5] text-danger"
          role="alert"
        >
          {loadError}
        </p>
      </div>
    );
  }

  if (classes.length === 0) {
    return <EmptyClasses filtered={Boolean(filters.semesterId || filters.programId)} />;
  }

  return <ClassTable classes={classes} onEdit={onEdit} />;
}

export function ClassList({
  classes,
  loadError,
  onEdit,
  filters = {},
  filterSemesters = [],
  filterPrograms = [],
  pagination = null,
}: ClassListProps): React.JSX.Element {
  return (
    <section aria-label="Daftar kelas" className={classCard}>
      <div className="border-b border-line p-3">
        <ClassFiltersForm filters={filters} programs={filterPrograms} semesters={filterSemesters} />
      </div>
      <ClassListBody classes={classes} filters={filters} loadError={loadError} onEdit={onEdit} />
      {loadError ? null : (
        <footer className={classFooter}>
          <p>{pagination ? `${pagination.total} kelas` : `${classes.length} kelas`}</p>
          <ClassesPagination
            {...(pagination ?? { page: 1, limit: 25, total: classes.length })}
            filters={filters}
          />
        </footer>
      )}
    </section>
  );
}

type ClassesPaginationProps = {
  page: number;
  limit: number;
  total: number;
  filters?: ClassListFilters;
};

function pageHref(page: number, filters: ClassListFilters): string {
  const search = new URLSearchParams({ page: String(page) });

  if (filters.semesterId) search.set("semesterId", filters.semesterId);

  if (filters.programId) search.set("programId", filters.programId);

  return `/kelas?${search.toString()}`;
}

export function ClassesPagination({
  page,
  limit,
  total,
  filters = {},
}: ClassesPaginationProps): React.JSX.Element | null {
  const pageCount = Math.ceil(total / limit);

  if (pageCount <= 1) return <span>Halaman {page}</span>;

  return (
    <nav aria-label="Paginasi kelas" className="flex flex-wrap items-center gap-2">
      <p aria-live="polite">
        Halaman {page} dari {pageCount}
      </p>
      {page > 1 ? (
        <Link
          aria-label="Halaman sebelumnya"
          className={classSmallButton}
          href={pageHref(page - 1, filters)}
        >
          Sebelumnya
        </Link>
      ) : null}
      {page < pageCount ? (
        <Link
          aria-label="Halaman berikutnya"
          className={classSmallButton}
          href={pageHref(page + 1, filters)}
        >
          Berikutnya
        </Link>
      ) : null}
    </nav>
  );
}
