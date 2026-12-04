import Link from "next/link";
import { Plus } from "lucide-react";
import type { ClassContext } from "@/modules/classes";

type ClassesHeaderProps = {
  disabled?: boolean;
  onCreate: () => void;
};

export function ClassesHeader({
  disabled = false,
  onCreate,
}: ClassesHeaderProps): React.JSX.Element {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
          Manajemen kelas
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Kelas</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Kelola informasi kelas, Program Studi, Mata Kuliah, dan Tahun Angkatan.
        </p>
      </div>
      <button
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
        disabled={disabled}
        onClick={onCreate}
        type="button"
      >
        <Plus aria-hidden="true" size={18} />
        Tambah kelas
      </button>
    </header>
  );
}

function EmptyClasses(): React.JSX.Element {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
      <h2 className="text-base font-semibold text-slate-900">Belum ada kelas.</h2>
      <p className="mt-1 max-w-md text-sm leading-6 text-slate-600">
        Tambahkan kelas untuk mulai mengelola informasi perkuliahan.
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
      <table className="w-full min-w-[760px] border-collapse text-left">
        <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-5 py-3" scope="col">
              Nama Kelas
            </th>
            <th className="px-5 py-3" scope="col">
              Mata Kuliah
            </th>
            <th className="px-5 py-3" scope="col">
              Program Studi
            </th>
            <th className="px-5 py-3" scope="col">
              Semester
            </th>
            <th className="px-5 py-3 text-right" scope="col">
              Aksi
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
          {classes.map((classItem) => (
            <tr className="align-top transition hover:bg-slate-50/80" key={classItem.id}>
              <th className="px-5 py-4 font-semibold text-slate-950" scope="row">
                {classItem.name}
              </th>
              <td className="px-5 py-4">
                {classItem.course.code} — {classItem.course.name}
              </td>
              <td className="px-5 py-4">{classItem.program.code}</td>
              <td className="px-5 py-4">
                {classItem.semester.term} {classItem.semester.startYear}/
                {classItem.semester.endYear}
              </td>
              <td className="px-5 py-4 text-right">
                <Link
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-50"
                  href={`/kelas/${classItem.id}`}
                >
                  Lihat rincian
                </Link>
                <button
                  className="ml-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  onClick={() => onEdit(classItem)}
                  type="button"
                >
                  Ubah informasi kelas
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type ClassListProps = {
  classes: ClassContext[];
  loadError: string | null;
  onEdit: (classItem: ClassContext) => void;
};

export function ClassList({ classes, loadError, onEdit }: ClassListProps): React.JSX.Element {
  return (
    <section
      aria-label="Daftar kelas"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      {loadError ? (
        <p
          className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          role="alert"
        >
          {loadError}
        </p>
      ) : classes.length === 0 ? (
        <EmptyClasses />
      ) : (
        <ClassTable classes={classes} onEdit={onEdit} />
      )}
    </section>
  );
}

type ClassesPaginationProps = {
  page: number;
  limit: number;
  total: number;
};

export function ClassesPagination({
  page,
  limit,
  total,
}: ClassesPaginationProps): React.JSX.Element | null {
  const pageCount = Math.ceil(total / limit);

  if (pageCount <= 1) return null;

  return (
    <nav
      aria-label="Paginasi kelas"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3"
    >
      <p aria-live="polite" className="text-sm text-slate-600">
        Halaman {page} dari {pageCount}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link
            aria-label="Halaman sebelumnya"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            href={`/kelas?page=${page - 1}`}
          >
            Sebelumnya
          </Link>
        ) : null}
        {page < pageCount ? (
          <Link
            aria-label="Halaman berikutnya"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50"
            href={`/kelas?page=${page + 1}`}
          >
            Berikutnya
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
