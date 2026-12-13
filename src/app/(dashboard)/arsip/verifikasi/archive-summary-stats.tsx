import type { ArchiveCompleteness } from "@/modules/archive/client";

type ArchiveSummaryStatsProps = {
  completeness: ArchiveCompleteness;
  hasLoadError: boolean;
};

function ArchiveStatCard({
  caption,
  label,
  testId,
  value,
}: {
  caption?: string;
  label: string;
  testId: string;
  value: string | number;
}): React.JSX.Element {
  return (
    <article className="min-h-[108px] min-w-0 rounded-card border border-line bg-surface p-4 shadow-card">
      <h2 className="text-[10px] font-bold text-muted">{label}</h2>
      <p
        className="mt-2 font-heading text-[27px] font-extrabold leading-none tracking-[-1px] text-navy"
        data-testid={testId}
      >
        {value}
      </p>
      {caption ? <p className="mt-1 text-[10px] text-muted">{caption}</p> : null}
    </article>
  );
}

export function ArchiveSummaryStats({
  completeness,
  hasLoadError,
}: ArchiveSummaryStatsProps): React.JSX.Element {
  const incompleteCount = Math.max(0, completeness.classCount - completeness.completeClassCount);

  return (
    <section aria-label="Ringkasan kelengkapan arsip" className="grid gap-3 sm:grid-cols-3">
      <ArchiveStatCard
        caption={hasLoadError ? "Data ringkasan belum tersedia" : "Kelas pada cakupan filter."}
        label="Total kelas"
        testId="archive-summary-total"
        value={hasLoadError ? "—" : completeness.classCount}
      />
      <ArchiveStatCard
        caption="DHK dan DHUN sudah diunggah."
        label="Lengkap"
        testId="archive-summary-complete"
        value={hasLoadError ? "—" : completeness.completeClassCount}
      />
      <ArchiveStatCard
        caption="Menunggu DHK atau DHUN."
        label="Belum lengkap"
        testId="archive-summary-incomplete"
        value={hasLoadError ? "—" : incompleteCount}
      />
    </section>
  );
}
