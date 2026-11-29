"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { LecturerDto } from "@/modules/master-data";

type LecturerListProps = {
  lecturers: LecturerDto[];
  totalCount: number;
  visibleLecturers: LecturerDto[];
  departments: string[];
  search: string;
  department: string;
  currentPage: number;
  pageCount: number;
  onSearchChange: (search: string) => void;
  onDepartmentChange: (department: string) => void;
  onPreviousPage: () => void;
  onNextPage: () => void;
  onEdit: (lecturer: LecturerDto) => void;
  onDelete: (lecturer: LecturerDto) => void;
};

const pageSize = 10;

export function LecturerList({
  lecturers,
  totalCount,
  visibleLecturers,
  departments,
  search,
  department,
  currentPage,
  pageCount,
  onSearchChange,
  onDepartmentChange,
  onPreviousPage,
  onNextPage,
  onEdit,
  onDelete,
}: LecturerListProps): React.JSX.Element {
  return (
    <section
      aria-label="Daftar dosen"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 sm:px-6">
        <div>
          <h2 className="text-lg font-bold text-slate-950">Daftar dosen</h2>
          <p className="mt-1 text-sm text-slate-600">
            {lecturers.length} dari {totalCount} dosen
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Cari NIP, nama, atau departemen</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={17}
            />
            <input
              aria-label="Cari NIP, nama, atau departemen"
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10"
              onChange={(event) => onSearchChange(event.currentTarget.value)}
              placeholder="Cari NIP, nama, atau departemen"
              type="search"
              value={search}
            />
          </label>
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600 sm:w-60">
            <span className="sr-only">Filter departemen</span>
            <select
              aria-label="Filter departemen"
              className="w-full bg-transparent text-base text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              onChange={(event) => onDepartmentChange(event.currentTarget.value)}
              value={department}
            >
              <option value="">Semua departemen</option>
              {departments.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {totalCount === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="text-base font-semibold text-slate-900">Belum ada data dosen.</p>
          <p className="mt-1 text-sm text-slate-600">Tambahkan dosen untuk mengisi daftar ini.</p>
        </div>
      ) : visibleLecturers.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="text-base font-semibold text-slate-900">Dosen tidak ditemukan.</p>
          <p className="mt-1 text-sm text-slate-600">Ubah kata kunci atau filter departemen.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">NIP</th>
                <th className="px-6 py-3">Nama dosen</th>
                <th className="px-6 py-3">Departemen</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleLecturers.map((lecturer) => (
                <tr className="text-slate-700" key={lecturer.id}>
                  <td className="whitespace-nowrap px-6 py-4 font-mono text-xs text-slate-600">
                    {lecturer.nip}
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-900">{lecturer.name}</td>
                  <td className="px-6 py-4">{lecturer.department}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        lecturer.active
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {lecturer.active ? "Aktif" : "Tidak aktif"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right">
                    <button
                      aria-label={`Ubah ${lecturer.nip}`}
                      className="min-h-9 rounded-lg px-3 text-sm font-semibold text-teal-800 transition hover:bg-teal-50"
                      onClick={() => onEdit(lecturer)}
                      type="button"
                    >
                      Ubah
                    </button>
                    <button
                      aria-label={`Hapus ${lecturer.nip}`}
                      className="min-h-9 rounded-lg px-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                      onClick={() => onDelete(lecturer)}
                      type="button"
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {lecturers.length > pageSize ? (
        <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p aria-live="polite">
            Menampilkan {(currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, lecturers.length)} dari {lecturers.length} dosen
          </p>
          <div className="flex items-center gap-3 self-end sm:self-auto">
            <span className="tabular-nums">
              Halaman {currentPage} dari {pageCount}
            </span>
            <button
              aria-label="Halaman sebelumnya"
              className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
              disabled={currentPage <= 1}
              onClick={onPreviousPage}
              type="button"
            >
              <ChevronLeft aria-hidden="true" size={18} />
            </button>
            <button
              aria-label="Halaman berikutnya"
              className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
              disabled={currentPage >= pageCount}
              onClick={onNextPage}
              type="button"
            >
              <ChevronRight aria-hidden="true" size={18} />
            </button>
          </div>
        </footer>
      ) : null}
    </section>
  );
}
