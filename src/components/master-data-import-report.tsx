import type { ImportReport } from "@/modules/master-data";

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
    <tr className="align-top text-slate-700">
      <td className="whitespace-nowrap px-4 py-3 tabular-nums">{issue.row}</td>
      <td className="whitespace-nowrap px-4 py-3">{fieldLabel(issue.field)}</td>
      <td className="min-w-64 break-words px-4 py-3">{issue.message}</td>
    </tr>
  );
}

export function MasterDataImportReport({ report }: { report: ImportReport }): React.JSX.Element {
  return (
    <section
      aria-labelledby="master-data-import-report-title"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2
            className="text-base font-semibold text-slate-950"
            id="master-data-import-report-title"
          >
            Laporan hasil impor
          </h2>
          <p aria-live="polite" className="mt-2 text-sm font-medium text-emerald-800">
            {report.inserted} baris berhasil diimpor
          </p>
          <p className="mt-1 text-sm font-medium text-amber-800">{report.failed} baris gagal</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
          {report.inserted} berhasil · {report.failed} gagal
        </span>
      </div>
      {report.issues.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold" scope="col">
                  Baris
                </th>
                <th className="px-4 py-3 font-semibold" scope="col">
                  Kolom
                </th>
                <th className="px-4 py-3 font-semibold" scope="col">
                  Alasan
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.issues.map((issue, index) => (
                <ImportIssueRow issue={issue} key={`${issue.row}-${issue.field}-${index}`} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
          Semua baris berhasil diimpor.
        </p>
      )}
    </section>
  );
}
