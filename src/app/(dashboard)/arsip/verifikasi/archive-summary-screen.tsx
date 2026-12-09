"use client";

import { useState, type FormEvent } from "react";
import { Download } from "lucide-react";
import type {
  ArchiveCompleteness,
  ArchiveScope,
  ArchiveSummaryRow,
} from "@/modules/archive/client";
import type { ProgramDto, SemesterDto } from "@/modules/master-data";
import {
  buildArchiveSummaryExportUrl,
  fetchArchiveSummaryExport,
  type ArchiveSummaryExportResult,
} from "./archive-summary-client";
import { ArchiveSummaryStats } from "./archive-summary-stats";
import { ArchiveSummaryTable } from "./archive-summary-table";

export type ArchiveSummaryScreenProps = {
  rows: ArchiveSummaryRow[];
  completeness: ArchiveCompleteness;
  filters: ArchiveScope;
  semesters: SemesterDto[];
  programs: ProgramDto[];
  loadError?: string | null;
  optionsError?: string | null;
  onExport?: (exportUrl: string) => Promise<ArchiveSummaryExportResult>;
};

export function ArchiveSummaryScreen({
  rows,
  completeness,
  filters,
  semesters,
  programs,
  loadError = null,
  optionsError = null,
  onExport = fetchArchiveSummaryExport,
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
      const result = await onExport(exportUrl);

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
    <main className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
            Workspace / Arsip
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Verifikasi Arsip
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Pantau kelengkapan DHK dan DHUN. Buka riwayat kelas untuk melihat atau mengelola berkas.
          </p>
        </div>

        <form action="/api/archive/summary/export" method="get" onSubmit={handleExportSubmit}>
          {filters.semesterId ? (
            <input name="semesterId" type="hidden" value={filters.semesterId} />
          ) : null}
          {filters.programId ? (
            <input name="programId" type="hidden" value={filters.programId} />
          ) : null}
          <button
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isExportDisabled}
            type="submit"
          >
            <Download aria-hidden="true" size={18} />
            {isExporting ? "Mengekspor rekap..." : "Ekspor Rekap"}
          </button>
        </form>
      </header>

      {optionsError ? (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          role="alert"
        >
          {optionsError}
        </p>
      ) : null}

      {exportError ? (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          role="alert"
        >
          {exportError}
        </p>
      ) : null}

      <ArchiveSummaryStats completeness={completeness} hasLoadError={Boolean(loadError)} />

      <ArchiveSummaryTable
        filters={filters}
        loadError={loadError}
        programs={programs}
        rows={rows}
        semesters={semesters}
      />
    </main>
  );
}
