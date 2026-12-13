import Link from "next/link";
import {
  formatArchiveStatusLabel,
  formatArchiveTimestamp,
  type ArchiveStatus,
  type ArchiveSummaryRow,
} from "@/modules/archive/client";
import {
  archiveFooter,
  archiveNoticeError,
  archiveTableCell,
  archiveTableHeadCell,
  archiveTableRow,
} from "../archive-patterns";

function statusBadgeClass(status: ArchiveStatus): string {
  return status === "sudah_unggah" ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn";
}

function ArchiveStatusBadge({
  status,
  testId,
}: {
  status: ArchiveStatus;
  testId: string;
}): React.JSX.Element {
  return (
    <span
      className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-extrabold ${statusBadgeClass(status)}`}
      data-testid={testId}
    >
      <span aria-hidden="true" className="size-[5px] rounded-full bg-current" />
      {formatArchiveStatusLabel(status)}
    </span>
  );
}

function EmptyArchiveSummary({ filtered }: { filtered: boolean }): React.JSX.Element {
  return (
    <div className="px-5 py-10 text-center">
      <h2 className="font-heading text-[13px] font-bold text-ink">
        {filtered
          ? "Tidak ada kelas yang cocok dengan filter."
          : "Belum ada kelas untuk diarsipkan."}
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-[10px] leading-5 text-muted">
        {filtered
          ? "Ubah kata kunci, semester, program studi, atau status untuk melihat rekap arsip lainnya."
          : "Tambahkan kelas pada Manajemen Kelas untuk mulai memantau kelengkapan DHK dan DHUN."}
      </p>
    </div>
  );
}

function ArchiveSummaryRowsTable({ rows }: { rows: ArchiveSummaryRow[] }): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table
        aria-label="Rekap kelengkapan arsip"
        className="w-full min-w-[940px] border-collapse text-left"
      >
        <thead>
          <tr>
            <th className={archiveTableHeadCell} scope="col">
              Semester
            </th>
            <th className={archiveTableHeadCell} scope="col">
              Kelas
            </th>
            <th className={archiveTableHeadCell} scope="col">
              Mata kuliah
            </th>
            <th className={archiveTableHeadCell} scope="col">
              Program studi
            </th>
            <th className={archiveTableHeadCell} scope="col">
              DHK
            </th>
            <th className={archiveTableHeadCell} scope="col">
              DHUN
            </th>
            <th className={archiveTableHeadCell} scope="col">
              Kelengkapan
            </th>
            <th className={archiveTableHeadCell} scope="col">
              Pembaruan terakhir
            </th>
            <th className={`${archiveTableHeadCell} text-right`} scope="col">
              Riwayat
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr className={archiveTableRow} key={row.classId}>
              <td className={`${archiveTableCell} whitespace-nowrap`}>
                {row.semester.term} {row.semester.startYear}/{row.semester.endYear}
              </td>
              <th className={`${archiveTableCell} text-left font-bold text-navy`} scope="row">
                <span className="block max-w-[16rem] whitespace-normal break-words">
                  {row.className}
                </span>
              </th>
              <td className={archiveTableCell}>
                <span className="block max-w-[18rem] whitespace-normal break-words">
                  {row.course.code} — {row.course.name}
                </span>
              </td>
              <td className={archiveTableCell}>
                <span className="block max-w-[18rem] whitespace-normal break-words">
                  {row.program.code} — {row.program.name}
                </span>
              </td>
              <td className={archiveTableCell}>
                <ArchiveStatusBadge status={row.dhk} testId="archive-row-dhk" />
              </td>
              <td className={archiveTableCell}>
                <ArchiveStatusBadge status={row.dhun} testId="archive-row-dhun" />
              </td>
              <td className={`${archiveTableCell} whitespace-nowrap`}>
                <span className="font-bold tabular-nums text-navy">{row.completedKinds}/2</span>
                <span className="block text-[9px] text-muted">
                  {row.completedKinds} dari 2 dokumen
                </span>
              </td>
              <td
                className={`${archiveTableCell} whitespace-nowrap`}
                data-testid="archive-row-last-changed"
              >
                {row.lastChangedAt ? (
                  <time dateTime={row.lastChangedAt}>
                    {formatArchiveTimestamp(row.lastChangedAt)}
                  </time>
                ) : (
                  formatArchiveTimestamp(null)
                )}
              </td>
              <td className={`${archiveTableCell} whitespace-nowrap text-right`}>
                <Link
                  className="inline-flex min-h-9 items-center rounded-lg border border-line bg-white px-2.5 text-[10px] font-bold text-navy transition hover:border-[#cbd7e2] hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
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
  filtered: boolean;
};

export function ArchiveSummaryTable({
  rows,
  loadError,
  filtered,
}: ArchiveSummaryTableProps): React.JSX.Element {
  if (loadError) {
    return (
      <div className="p-3">
        <p className={archiveNoticeError} role="alert">
          {loadError}
        </p>
      </div>
    );
  }

  if (rows.length === 0) {
    return <EmptyArchiveSummary filtered={filtered} />;
  }

  return (
    <>
      <ArchiveSummaryRowsTable rows={rows} />
      <div className={archiveFooter}>
        <span>{rows.length} kelas ditampilkan</span>
        <span>Riwayat terbaru ditampilkan lebih dulu</span>
      </div>
    </>
  );
}
