import Link from "next/link";
import type { ArchiveCompleteness } from "@/modules/archive/client";
import type { OperationalSummary } from "@/modules/dashboard";
import { archiveCompletionPercentage } from "./dashboard-format";

type ArchiveResult = OperationalSummary["archive"];

type ArchiveRowProps = {
  label: string;
  value: number;
  testId: string;
};

function ArchiveRow({ label, value, testId }: ArchiveRowProps): React.JSX.Element {
  return (
    <div className="flex items-baseline justify-between gap-2 text-[10px] text-muted">
      <dt>{label}</dt>
      <dd className="font-bold tabular-nums text-ink" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

function ArchiveContent({
  completeness,
}: {
  completeness: ArchiveCompleteness;
}): React.JSX.Element {
  const percentage = archiveCompletionPercentage(completeness);
  const pending = Math.max(0, completeness.classCount - completeness.completeClassCount);

  return (
    <div className="flex flex-1 flex-col" data-testid="dashboard-archive-complete">
      <div className="mt-4 flex flex-1 items-center gap-4">
        <div
          aria-label={`${percentage}% kelas lengkap`}
          className="relative grid size-[116px] shrink-0 place-items-center rounded-full"
          role="img"
          style={{
            background: `conic-gradient(var(--green) 0 ${percentage}%, #e4e9ed ${percentage}% 100%)`,
          }}
        >
          <span
            className="relative grid size-[84px] place-items-center rounded-full bg-surface text-center"
            data-testid="dashboard-archive-donut"
          >
            <span className="font-heading text-[22px] font-extrabold leading-none text-ink">
              {percentage}%
              <span className="mt-0.5 block text-[9px] font-medium text-muted">lengkap</span>
            </span>
          </span>
        </div>

        <dl className="min-w-0 flex-1 space-y-1.5">
          <ArchiveRow
            label="Total kelas"
            testId="dashboard-archive-class-count"
            value={completeness.classCount}
          />
          <ArchiveRow
            label="DHK sudah unggah"
            testId="dashboard-archive-dhk-count"
            value={completeness.dhkUploaded}
          />
          <ArchiveRow
            label="DHUN sudah unggah"
            testId="dashboard-archive-dhun-count"
            value={completeness.dhunUploaded}
          />
          <ArchiveRow
            label="Kelas lengkap"
            testId="dashboard-archive-complete-count"
            value={completeness.completeClassCount}
          />
          <ArchiveRow
            label="Menunggu berkas"
            testId="dashboard-archive-pending-count"
            value={pending}
          />
        </dl>
      </div>

      <div
        aria-label="Kelengkapan arsip"
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={percentage}
        aria-valuetext={`${percentage}% kelas lengkap`}
        className="mt-4 h-[7px] overflow-hidden rounded-full bg-[#edf1f4]"
        role="progressbar"
      >
        <span className="block h-full rounded-full bg-ok" style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

function ArchiveEmpty(): React.JSX.Element {
  return (
    <p
      className="mt-4 rounded-xl border border-dashed border-line bg-[#fbfcfd] px-3 py-4 text-xs leading-5 text-muted"
      data-testid="dashboard-archive-empty"
    >
      Cakupan kosong: belum ada kelas pada semester aktif, jadi belum ada DHK atau DHUN yang dapat
      diarsipkan.
    </p>
  );
}

function ArchiveError({ message }: { message: string }): React.JSX.Element {
  return (
    <p
      className="mt-4 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
      data-testid="dashboard-archive-error"
      role="alert"
    >
      {message}
    </p>
  );
}

export function DashboardArchiveCard({ archive }: { archive: ArchiveResult }): React.JSX.Element {
  return (
    <section
      aria-labelledby="dashboard-archive-heading"
      className="flex min-w-0 flex-col rounded-card border border-line bg-surface p-4 shadow-card"
      data-testid="dashboard-archive-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            className="font-heading text-sm font-bold tracking-[-0.2px] text-ink"
            id="dashboard-archive-heading"
          >
            Kelengkapan arsip
          </h2>
          <p className="mt-1 text-[10px] text-muted">DHK dan DHUN pada semester aktif.</p>
        </div>
        <Link
          className="inline-flex items-center rounded-lg border border-line px-2.5 py-1.5 text-[10px] font-bold text-navy transition hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
          href="/arsip/verifikasi"
        >
          Buka rekap
        </Link>
      </div>

      {!archive.ok ? (
        <ArchiveError message={archive.error.message} />
      ) : archive.data.classCount === 0 ? (
        <ArchiveEmpty />
      ) : (
        <ArchiveContent completeness={archive.data} />
      )}
    </section>
  );
}
