import type { ImportReport } from "@/modules/master-data";
import {
  MasterDataNotice,
  MasterDataStatus,
  MasterDataTable,
  masterDataCard,
  masterDataTableHeadCell,
  masterDataTableRow,
} from "./master-data-patterns";
import type { ImportScreenCopy } from "./master-data-import-support";

type ImportIssue = ImportReport["issues"][number];

const fieldLabels = [
  ["angkatan", "Angkatan"],
  ["departemen", "Departemen"],
  ["email", "Email"],
  ["kode_prodi", "Kode prodi"],
  ["nama", "Nama"],
  ["nip", "NIP"],
  ["nim", "NIM"],
  ["no_telepon", "No. telepon"],
] as const;

function fieldLabel(field: string): string {
  return fieldLabels.find(([name]) => name === field)?.[1] ?? field;
}

function ImportIssueRow({ issue }: { issue: ImportIssue }): React.JSX.Element {
  return (
    <tr className={masterDataTableRow}>
      <td className="whitespace-nowrap px-3 py-3 text-[11px] tabular-nums text-ink">{issue.row}</td>
      <td className="whitespace-nowrap px-3 py-3 text-[11px] text-ink">
        {fieldLabel(issue.field)}
      </td>
      <td className="min-w-64 whitespace-normal break-words px-3 py-3 text-[11px] text-ink">
        {issue.message}
      </td>
    </tr>
  );
}

export function MasterDataImportReport({
  copy,
  report,
}: {
  copy: ImportScreenCopy;
  report: ImportReport;
}): React.JSX.Element {
  const titleId = "master-data-import-report-title";
  const statusTone = report.failed > 0 ? "warning" : report.inserted > 0 ? "active" : "pending";

  return (
    <section aria-labelledby={titleId} className={masterDataCard}>
      <div className="flex flex-wrap items-start justify-between gap-3 p-[18px]">
        <div className="min-w-0">
          <h2 className="font-heading text-sm font-bold tracking-[-0.2px] text-ink" id={titleId}>
            {copy.reportTitle}
          </h2>
          <p className="mt-1 text-[11px] leading-4 text-[#506174]">{copy.reportCaption}</p>
          {report.inserted + report.failed > 0 ? (
            <p aria-live="polite" className="mt-2 text-[11px] font-semibold text-ok">
              {report.inserted} baris berhasil diimpor
            </p>
          ) : null}
          {report.failed > 0 ? (
            <p className="mt-1 text-[11px] font-semibold text-[#8a5512]">
              {report.failed} baris gagal
            </p>
          ) : null}
        </div>
        <MasterDataStatus tone={statusTone}>
          {report.inserted} berhasil · {report.failed} gagal
        </MasterDataStatus>
      </div>

      {report.issues.length > 0 ? (
        <div className="border-t border-line">
          <MasterDataTable label="Baris yang gagal diimpor">
            <thead>
              <tr>
                <th className={masterDataTableHeadCell} scope="col">
                  Baris
                </th>
                <th className={masterDataTableHeadCell} scope="col">
                  Kolom
                </th>
                <th className={masterDataTableHeadCell} scope="col">
                  Alasan
                </th>
              </tr>
            </thead>
            <tbody>
              {report.issues.map((issue, index) => (
                <ImportIssueRow issue={issue} key={`${issue.row}-${issue.field}-${index}`} />
              ))}
            </tbody>
          </MasterDataTable>
        </div>
      ) : report.inserted > 0 ? (
        <div className="border-t border-line p-[18px]">
          <MasterDataNotice tone="success">Semua baris berhasil diimpor.</MasterDataNotice>
        </div>
      ) : (
        <div className="border-t border-line p-[18px]">
          <MasterDataNotice tone="warning">
            Tidak ada baris yang dapat diimpor. Periksa isi berkas lalu coba lagi.
          </MasterDataNotice>
        </div>
      )}
    </section>
  );
}
