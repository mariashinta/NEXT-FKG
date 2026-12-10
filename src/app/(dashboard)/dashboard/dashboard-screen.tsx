import Link from "next/link";
import type { ArchiveCompleteness } from "@/modules/archive/client";
import type { OperationalSummary } from "@/modules/dashboard";

export type DashboardScreenProps =
  | { summary: OperationalSummary; loadError?: null }
  | { loadError: string };

type SummaryCardProps = {
  label: string;
  value: number;
  caption: string;
  testId: string;
};

type ArchiveStatProps = {
  label: string;
  value: number;
  testId: string;
};

function SummaryCard({ label, value, caption, testId }: SummaryCardProps): React.JSX.Element {
  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</h2>
      <p className="text-3xl font-bold tabular-nums text-slate-950" data-testid={testId}>
        {value}
      </p>
      <p className="text-xs leading-5 text-slate-600">{caption}</p>
    </article>
  );
}

function ArchiveStat({ label, value, testId }: ArchiveStatProps): React.JSX.Element {
  return (
    <div className="min-w-0 rounded-xl bg-slate-50 p-4">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums text-slate-950" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

function archiveCompletionPercentage(archive: ArchiveCompleteness): number {
  if (archive.classCount === 0) {
    return 0;
  }

  return Math.round((archive.completeClassCount / archive.classCount) * 100);
}

function ArchiveSummary({ archive }: { archive: ArchiveCompleteness }): React.JSX.Element {
  if (archive.classCount === 0) {
    return (
      <section
        aria-labelledby="dashboard-archive-heading"
        className="rounded-2xl border border-dashed border-slate-300 bg-white p-5"
      >
        <h2
          className="text-xs font-bold uppercase tracking-wide text-slate-500"
          id="dashboard-archive-heading"
        >
          Status Arsip
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-600" data-testid="dashboard-archive-empty">
          Cakupan kosong: belum ada kelas pada semester aktif, jadi belum ada DHK atau DHUN yang
          dapat diarsipkan.
        </p>
      </section>
    );
  }

  const percentage = archiveCompletionPercentage(archive);

  const pendingDocuments = Math.max(
    0,
    archive.classCount * 2 - archive.dhkUploaded - archive.dhunUploaded,
  );

  return (
    <section
      aria-labelledby="dashboard-archive-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2
            className="text-xs font-bold uppercase tracking-wide text-slate-500"
            id="dashboard-archive-heading"
          >
            Status Arsip
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Kelengkapan DHK dan DHUN pada semester aktif.
          </p>
        </div>
        <p
          className="text-2xl font-bold tabular-nums text-emerald-800"
          data-testid="dashboard-archive-percentage"
        >
          {percentage}%
        </p>
      </div>

      <div
        aria-label="Kelengkapan arsip"
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={percentage}
        aria-valuetext={`${percentage}% kelas lengkap`}
        className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
      >
        <div className="h-full rounded-full bg-emerald-600" style={{ width: `${percentage}%` }} />
      </div>

      <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <ArchiveStat
          label="Total kelas"
          testId="dashboard-archive-class-count"
          value={archive.classCount}
        />
        <ArchiveStat
          label="DHK sudah unggah"
          testId="dashboard-archive-dhk-count"
          value={archive.dhkUploaded}
        />
        <ArchiveStat
          label="DHUN sudah unggah"
          testId="dashboard-archive-dhun-count"
          value={archive.dhunUploaded}
        />
        <ArchiveStat
          label="Kelas lengkap"
          testId="dashboard-archive-complete-count"
          value={archive.completeClassCount}
        />
        <ArchiveStat
          label="Dokumen menunggu"
          testId="dashboard-archive-pending-count"
          value={pendingDocuments}
        />
      </dl>
    </section>
  );
}

function DashboardHeader(): React.JSX.Element {
  return (
    <header className="min-w-0">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
        Workspace / Dasbor
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Dasbor</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
        Ringkasan operasional program studi, kelas, mahasiswa, dan arsip pada semester aktif.
      </p>
    </header>
  );
}

function DashboardLoadError({ message }: { message: string }): React.JSX.Element {
  return (
    <section
      aria-labelledby="dashboard-load-error-heading"
      className="rounded-2xl border border-rose-200 bg-rose-50 p-5"
      role="alert"
    >
      <h2 className="text-lg font-semibold text-rose-900" id="dashboard-load-error-heading">
        Ringkasan dasbor belum dapat dimuat.
      </h2>
      <p className="mt-2 text-sm leading-6 text-rose-800">{message}</p>
      <Link
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800"
        href="/dashboard"
      >
        Coba lagi
      </Link>
    </section>
  );
}

export function DashboardScreen(props: DashboardScreenProps): React.JSX.Element {
  if (!("summary" in props)) {
    return (
      <main className="space-y-6">
        <DashboardHeader />
        <DashboardLoadError message={props.loadError} />
      </main>
    );
  }

  const { summary } = props;

  const classCaption =
    summary.activeClassCount === 0
      ? "Cakupan kosong: belum ada kelas pada semester aktif."
      : "Kelas pada semua semester aktif.";

  const programCaption =
    summary.programCount === 0 ? "Belum ada program studi terdaftar." : "Program studi terdaftar.";

  const studentCaption =
    summary.activeStudentCount === 0
      ? "Belum ada mahasiswa berstatus aktif."
      : "Mahasiswa berstatus aktif.";

  return (
    <main className="space-y-6">
      <DashboardHeader />

      <section
        aria-label="Ringkasan indikator utama"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        <SummaryCard
          caption={programCaption}
          label="Program Studi"
          testId="dashboard-program-count"
          value={summary.programCount}
        />
        <SummaryCard
          caption={classCaption}
          label="Kelas Semester Aktif"
          testId="dashboard-class-count"
          value={summary.activeClassCount}
        />
        <SummaryCard
          caption={studentCaption}
          label="Mahasiswa Aktif"
          testId="dashboard-student-count"
          value={summary.activeStudentCount}
        />
      </section>

      <ArchiveSummary archive={summary.archive} />
    </main>
  );
}
