"use client";

import { Download } from "lucide-react";
import { useState, type FormEvent } from "react";
import type {
  ArchiveCompleteness,
  ArchiveSummaryFilters,
  ArchiveSummaryRow,
} from "@/modules/archive/client";
import type { ProgramDto, SemesterDto } from "@/modules/master-data";
import { archiveCard, archiveNoticeError, archivePrimaryButton } from "../archive-patterns";
import { buildArchiveSummaryExportUrl, fetchArchiveSummaryExport } from "./archive-summary-client";
import { ArchiveSummaryFilters as ArchiveSummaryFilterForm } from "./archive-summary-filters";
import { ArchiveSummaryStats } from "./archive-summary-stats";
import { ArchiveSummaryTable } from "./archive-summary-table";

export type ArchiveSummaryScreenProps = {
  rows: ArchiveSummaryRow[];
  completeness: ArchiveCompleteness;
  filters: ArchiveSummaryFilters;
  semesters: SemesterDto[];
  programs: ProgramDto[];
  loadError?: string | null;
  optionsError?: string | null;
};

function hasArchiveFilters(filters: ArchiveSummaryFilters): boolean {
  return Boolean(filters.search || filters.status || filters.semesterId || filters.programId);
}

function ExportHiddenFilters({ filters }: { filters: ArchiveSummaryFilters }): React.JSX.Element {
  return (
    <>
      {filters.semesterId ? (
        <input name="semesterId" type="hidden" value={filters.semesterId} />
      ) : null}
      {filters.programId ? (
        <input name="programId" type="hidden" value={filters.programId} />
      ) : null}
      {filters.search ? <input name="search" type="hidden" value={filters.search} /> : null}
      {filters.status ? <input name="status" type="hidden" value={filters.status} /> : null}
    </>
  );
}

function ArchiveSummaryHeader({
  filters,
  isExportDisabled,
  isExporting,
  onExport,
}: {
  filters: ArchiveSummaryFilters;
  isExportDisabled: boolean;
  isExporting: boolean;
  onExport: (event: FormEvent<HTMLFormElement>) => void;
}): React.JSX.Element {
  return (
    <header className="flex flex-col gap-[18px] nav:flex-row nav:items-end nav:justify-between">
      <div className="min-w-0">
        <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-[#2f6d99]">
          Workspace / Arsip
        </p>
        <h1 className="mt-1.5 font-heading text-[23px] font-extrabold leading-[1.2] tracking-[-0.8px] text-ink nav:text-[30px]">
          Arsip Digital
        </h1>
        <p className="mt-1.5 max-w-3xl text-xs leading-5 text-muted">
          Pantau kelengkapan DHK dan DHUN. Buka riwayat kelas untuk melihat atau mengelola berkas.
        </p>
      </div>

      <form
        action="/api/archive/summary/export"
        className="w-full shrink-0 nav:w-auto"
        method="get"
        onSubmit={onExport}
      >
        <ExportHiddenFilters filters={filters} />
        <button
          className={`${archivePrimaryButton} w-full whitespace-nowrap nav:w-auto`}
          disabled={isExportDisabled}
          type="submit"
        >
          <Download aria-hidden="true" size={15} />
          {isExporting ? "Mengekspor rekap..." : "Ekspor rekap CSV"}
        </button>
      </form>
    </header>
  );
}

export function ArchiveSummaryScreen({
  rows,
  completeness,
  filters,
  semesters,
  programs,
  loadError = null,
  optionsError = null,
}: ArchiveSummaryScreenProps): React.JSX.Element {
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportUrl = buildArchiveSummaryExportUrl(filters);
  const isExportDisabled = Boolean(loadError) || isExporting;

  async function runExport(): Promise<void> {
    if (isExportDisabled) return;

    setExportError(null);
    setIsExporting(true);

    try {
      const result = await fetchArchiveSummaryExport(exportUrl);

      if (!result.ok) {
        setExportError(result.error.message);
      }
    } finally {
      setIsExporting(false);
    }
  }

  function handleExportSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void runExport();
  }

  return (
    <main className="space-y-[13px]">
      <ArchiveSummaryHeader
        filters={filters}
        isExportDisabled={isExportDisabled}
        isExporting={isExporting}
        onExport={handleExportSubmit}
      />

      {optionsError ? (
        <p className={archiveNoticeError} role="alert">
          {optionsError}
        </p>
      ) : null}

      {exportError ? (
        <p className={archiveNoticeError} role="alert">
          {exportError}
        </p>
      ) : null}

      <ArchiveSummaryStats completeness={completeness} hasLoadError={Boolean(loadError)} />

      <section aria-label="Daftar rekap arsip" className={archiveCard}>
        <ArchiveSummaryFilterForm filters={filters} programs={programs} semesters={semesters} />
        <ArchiveSummaryTable
          filtered={hasArchiveFilters(filters)}
          loadError={loadError}
          rows={rows}
        />
      </section>
    </main>
  );
}
