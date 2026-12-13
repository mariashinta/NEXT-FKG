import { Download } from "lucide-react";
import type { ImportKind } from "@/modules/master-data";
import {
  MasterDataNotice,
  masterDataCard,
  masterDataSecondaryButton,
} from "./master-data-patterns";
import { importPath, type ImportScreenCopy } from "./master-data-import-support";

export function MasterDataImportFormatPanel({
  copy,
  kind,
}: {
  copy: ImportScreenCopy;
  kind: ImportKind;
}): React.JSX.Element {
  const titleId = `master-data-import-format-${kind}`;
  const columns = `Kolom wajib ${copy.label.toLowerCase()}: ${copy.requiredColumns}.`;

  const optionalColumns = copy.optionalColumns
    ? ` Kolom ${copy.optionalColumns} bersifat opsional.`
    : "";

  return (
    <section aria-labelledby={titleId} className={`${masterDataCard} p-[18px]`}>
      <div className="mb-3">
        <h2 className="font-heading text-sm font-bold tracking-[-0.2px] text-ink" id={titleId}>
          {copy.formatTitle}
        </h2>
        <p className="mt-1 text-[11px] leading-4 text-[#506174]">
          {columns}
          {optionalColumns}
        </p>
      </div>
      <MasterDataNotice>{copy.formatNotice}</MasterDataNotice>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          className={masterDataSecondaryButton}
          download
          href={`${importPath}/${kind}/template?format=xlsx`}
        >
          <Download aria-hidden="true" size={15} />
          Unduh templat Excel
        </a>
        <a
          className={masterDataSecondaryButton}
          download
          href={`${importPath}/${kind}/template?format=csv`}
        >
          <Download aria-hidden="true" size={15} />
          Unduh templat CSV
        </a>
      </div>
    </section>
  );
}
