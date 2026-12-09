import Link from "next/link";
import {
  formatArchiveStatusLabel,
  formatArchiveTimestamp,
  type ArchiveScope,
  type ArchiveStatus,
  type ArchiveSummaryRow,
} from "@/modules/archive/client";
import type { ProgramDto, SemesterDto } from "@/modules/master-data";
import { ArchiveSummaryFilters } from "./archive-summary-filters";

function statusBadgeClass(status: ArchiveStatus): string {
  return status === "sudah_unggah"
    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
    : "border-amber-200 bg-amber-50 text-amber-900";
}

function EmptyArchiveSummary({ filtered }: { filtered: boolean }): React.JSX.Element {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
      <h2 className="text-base font-semibold text-slate-900">
        {filtered
          ? "Tidak ada kelas yang cocok dengan filter."
          : "Belum ada kelas untuk diarsipkan."}
      </h2>
      <p className="mt-1 max-w-md text-sm leading-6 text-slate-600">
        {filtered
          ? "Ubah pilihan semester atau Program Studi untuk melihat rekap arsip lainnya."
          : "Tambahkan kelas pada Manajemen Kelas untuk mulai memantau kelengkapan DHK dan DHUN."}
      </p>
    </div>
  );
}

type ArchiveSummaryRowsTableProps = {
  rows: ArchiveSummaryRow[];
};

function ArchiveSummaryRowsTable({ rows }: ArchiveSummaryRowsTableProps): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table
        aria-label="Rekap kelengkapan arsip"
        className="w-full min-w-[940px] border-collapse text-left"
      >
        <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="py-3 pl-5 pr-3" scope="col">
              Semester
            </th>
            <th className="px-3 py-3" scope="col">
              Kelas
            </th>
            <th className="px-3 py-3" scope="col">
              Mata Kuliah
            </th>
            <th className="px-3 py-3" scope="col">
              Program Studi
            </th>
            <th className="px-3 py-3" scope="col">
              DHK
            </th>
            <th className="px-3 py-3" scope="col">
              DHUN
            </th>
            <th className="px-3 py-3" scope="col">
              Kelengkapan
            </th>
            <th className="px-3 py-3" scope="col">
              Pembaruan Terakhir
            </th>
            <th className="py-3 pl-3 pr-5 text-right" scope="col">
              Riwayat
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
          {rows.map((row) => (
            <tr className="align-top transition hover:bg-slate-50/80" key={row.classId}>
              <td className="whitespace-nowrap py-4 pl-5 pr-3">
                {row.semester.term} {row.semester.startYear}/{row.semester.endYear}
              </td>
              <th className="px-3 py-4 font-semibold text-slate-950" scope="row">
                <span className="block min-w-0 break-words">{row.className}</span>
              </th>
              <td className="px-3 py-4">
                <span className="block min-w-0 break-words">
                  {row.course.code} — {row.course.name}
                </span>
              </td>
              <td className="px-3 py-4">
                <span className="block min-w-0 break-words">
                  {row.program.code} — {row.program.name}
                </span>
              </td>
              <td className="px-3 py-4">
                <span
                  className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${statusBadgeClass(row.dhk)}`}
                  data-testid="archive-row-dhk"
                >
                  {formatArchiveStatusLabel(row.dhk)}
                </span>
              </td>
              <td className="px-3 py-4">
                <span
                  className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${statusBadgeClass(row.dhun)}`}
                  data-testid="archive-row-dhun"
                >
                  {formatArchiveStatusLabel(row.dhun)}
                </span>
              </td>
              <td className="whitespace-nowrap px-3 py-4">
                <span className="font-semibold tabular-nums text-slate-950">
                  {row.completedKinds}/2
                </span>
                <span className="block text-xs text-slate-500">
                  {row.completedKinds} dari 2 dokumen
                </span>
              </td>
              <td className="whitespace-nowrap px-3 py-4" data-testid="archive-row-last-changed">
                {row.lastChangedAt ? (
                  <time dateTime={row.lastChangedAt}>
                    {formatArchiveTimestamp(row.lastChangedAt)}
                  </time>
                ) : (
                  formatArchiveTimestamp(null)
                )}
              </td>
              <td className="whitespace-nowrap py-4 pl-3 pr-5 text-right">
                <Link
                  className="inline-flex min-h-9 items-center rounded-lg px-2.5 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                  href={`/kelas/${row.classId}/arsip`}
                >
                  Lihat riwayat
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type ArchiveSummaryTableProps = {
  rows: ArchiveSummaryRow[];
  loadError: string | null;
  filters: ArchiveScope;
  semesters: SemesterDto[];
  programs: ProgramDto[];
};

export function ArchiveSummaryTable({
  rows,
  loadError,
  filters,
  semesters,
  programs,
}: ArchiveSummaryTableProps): React.JSX.Element {
  const hasActiveFilters = Boolean(filters.semesterId || filters.programId);

  return (
    <section
      aria-label="Daftar rekap arsip"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <ArchiveSummaryFilters filters={filters} programs={programs} semesters={semesters} />
      {loadError ? (
        <p
          className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          role="alert"
        >
          {loadError}
        </p>
      ) : rows.length === 0 ? (
        <EmptyArchiveSummary filtered={hasActiveFilters} />
      ) : (
        <ArchiveSummaryRowsTable rows={rows} />
      )}
    </section>
  );
}
