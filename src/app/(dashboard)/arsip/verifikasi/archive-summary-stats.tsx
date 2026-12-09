import type { ArchiveCompleteness } from "@/modules/archive/client";

type ArchiveSummaryStatsProps = {
  completeness: ArchiveCompleteness;
  hasLoadError: boolean;
};

export function ArchiveSummaryStats({
  completeness,
  hasLoadError,
}: ArchiveSummaryStatsProps): React.JSX.Element {
  const incompleteCount = Math.max(0, completeness.classCount - completeness.completeClassCount);

  return (
    <section
      aria-label="Ringkasan kelengkapan arsip"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Total kelas</p>
        <p
          className="mt-2 text-2xl font-bold tabular-nums text-slate-950"
          data-testid="archive-summary-total"
        >
          {hasLoadError ? "—" : completeness.classCount}
        </p>
        <p className="mt-1 text-xs text-slate-600">
          {hasLoadError ? "Data ringkasan belum tersedia" : `${incompleteCount} belum lengkap`}
        </p>
      </article>

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Lengkap</p>
        <p
          className="mt-2 text-2xl font-bold tabular-nums text-emerald-800"
          data-testid="archive-summary-complete"
        >
          {hasLoadError ? "—" : completeness.completeClassCount}
        </p>
        <p className="mt-1 text-xs text-slate-600">DHK dan DHUN sudah diunggah</p>
      </article>

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">DHK sudah unggah</p>
        <p
          className="mt-2 text-2xl font-bold tabular-nums text-slate-950"
          data-testid="archive-summary-dhk"
        >
          {hasLoadError ? "—" : completeness.dhkUploaded}
        </p>
        <p className="mt-1 text-xs text-slate-600">
          {hasLoadError ? "—" : `Dari ${completeness.classCount} kelas`}
        </p>
      </article>

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
          DHUN sudah unggah
        </p>
        <p
          className="mt-2 text-2xl font-bold tabular-nums text-slate-950"
          data-testid="archive-summary-dhun"
        >
          {hasLoadError ? "—" : completeness.dhunUploaded}
        </p>
        <p className="mt-1 text-xs text-slate-600">
          {hasLoadError ? "—" : `Dari ${completeness.classCount} kelas`}
        </p>
      </article>
    </section>
  );
}
