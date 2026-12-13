import type { ImportPreview } from "@/modules/master-data";
import {
  MasterDataNotice,
  MasterDataStatus,
  MasterDataTable,
  masterDataCard,
  masterDataPrimaryButton,
  masterDataTableHeadCell,
  masterDataTableRow,
} from "./master-data-patterns";
import type { ImportScreenCopy } from "./master-data-import-support";

const outcomeTone = { valid: "active", skipped: "pending", failed: "inactive" } as const;

const outcomeLabel = { valid: "Siap diimpor", skipped: "Dilewati", failed: "Gagal" } as const;

export function MasterDataImportPreview({
  copy,
  isImporting,
  onConfirm,
  preview,
}: {
  copy: ImportScreenCopy;
  isImporting: boolean;
  onConfirm: () => void;
  preview: ImportPreview;
}): React.JSX.Element {
  const titleId = "master-data-import-preview-title";
  const blocked = preview.skipped + preview.invalid;
  const statusTone = preview.valid === 0 ? "inactive" : blocked > 0 ? "warning" : "active";

  return (
    <section aria-labelledby={titleId} className={masterDataCard}>
      <div className="flex flex-wrap items-start justify-between gap-3 p-[18px]">
        <div className="min-w-0">
          <h2 className="font-heading text-sm font-bold tracking-[-0.2px] text-ink" id={titleId}>
            {copy.reportTitle}
          </h2>
          <p className="mt-1 text-[11px] leading-4 text-[#506174]">{copy.previewCaption}</p>
          <p aria-live="polite" className="mt-2 text-[11px] font-semibold text-ok">
            {preview.valid} baris siap diimpor
          </p>
          {blocked > 0 ? (
            <p className="mt-1 text-[11px] font-semibold text-[#8a5512]">
              {preview.skipped} dilewati · {preview.invalid} gagal
            </p>
          ) : null}
        </div>
        <MasterDataStatus tone={statusTone}>
          {preview.valid} siap · {preview.skipped} dilewati · {preview.invalid} gagal
        </MasterDataStatus>
      </div>

      <div className="border-t border-line">
        <MasterDataTable label="Pratinjau baris berkas impor">
          <thead>
            <tr>
              <th className={masterDataTableHeadCell} scope="col">
                Baris
              </th>
              <th className={masterDataTableHeadCell} scope="col">
                {copy.identifierLabel}
              </th>
              <th className={masterDataTableHeadCell} scope="col">
                Nama
              </th>
              {copy.departmentLabel ? (
                <th className={masterDataTableHeadCell} scope="col">
                  {copy.departmentLabel}
                </th>
              ) : null}
              <th className={masterDataTableHeadCell} scope="col">
                Hasil
              </th>
            </tr>
          </thead>
          <tbody>
            {preview.rows.map((row) => (
              <tr className={masterDataTableRow} key={row.row}>
                <td className="whitespace-nowrap px-3 py-3 text-[11px] tabular-nums text-ink">
                  {row.row}
                </td>
                <td className="min-w-36 whitespace-normal break-all px-3 py-3 text-[11px] text-ink">
                  {row.identifier || "—"}
                </td>
                <td className="min-w-40 whitespace-normal break-words px-3 py-3 text-[11px] text-ink">
                  {row.name || "—"}
                </td>
                {copy.departmentLabel ? (
                  <td className="min-w-36 whitespace-normal break-words px-3 py-3 text-[11px] text-ink">
                    {row.department || "—"}
                  </td>
                ) : null}
                <td className="min-w-52 whitespace-normal break-words px-3 py-3 text-[11px] text-ink">
                  <MasterDataStatus tone={outcomeTone[row.outcome]}>
                    {outcomeLabel[row.outcome]}
                  </MasterDataStatus>
                  {row.reason ? (
                    <span className="ml-2 text-[11px] text-[#506174]">{row.reason}</span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </MasterDataTable>
      </div>

      {preview.valid === 0 ? (
        <div className="border-t border-line p-[18px]">
          <MasterDataNotice tone="warning">
            Tidak ada baris valid untuk diimpor. Perbaiki berkas lalu unggah ulang.
          </MasterDataNotice>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line p-[18px]">
        <button
          className={masterDataPrimaryButton}
          disabled={preview.valid === 0 || isImporting}
          onClick={onConfirm}
          type="button"
        >
          {isImporting ? "Mengimpor..." : copy.confirmLabel}
        </button>
      </div>
    </section>
  );
}
