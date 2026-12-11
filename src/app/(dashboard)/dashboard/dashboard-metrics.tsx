import type { OperationalSummary } from "@/modules/dashboard";
import { archiveCompletionPercentage } from "./dashboard-format";

type MetricCardProps = {
  label: string;
  value: string | number;
  caption: string;
  testId: string;
};

function MetricCard({ label, value, caption, testId }: MetricCardProps): React.JSX.Element {
  return (
    <article className="min-h-[108px] min-w-0 rounded-card border border-line bg-surface p-4 shadow-card">
      <h2 className="text-[10px] font-bold text-muted">{label}</h2>
      <p
        className="mt-2 font-heading text-[27px] font-extrabold leading-none tracking-[-1px] text-navy"
        data-testid={testId}
      >
        {value}
      </p>
      <p className="mt-1 text-[10px] text-muted">{caption}</p>
    </article>
  );
}

function programCaption(count: number): string {
  return count === 0 ? "Belum ada program studi terdaftar." : "Program studi terdaftar.";
}

function classCaption(count: number): string {
  return count === 0 ? "Belum ada kelas pada semester aktif." : "Kelas pada semua semester aktif.";
}

function studentCaption(count: number): string {
  return count === 0 ? "Belum ada mahasiswa berstatus aktif." : "Mahasiswa berstatus aktif.";
}

export function DashboardMetrics({ summary }: { summary: OperationalSummary }): React.JSX.Element {
  const archive = summary.archive;
  const percentage = archive.ok ? archiveCompletionPercentage(archive.data) : null;

  let archiveCaption = "Status arsip belum tersedia.";

  if (archive.ok) {
    archiveCaption =
      archive.data.classCount === 0
        ? "Belum ada kelas pada semester aktif."
        : `${archive.data.completeClassCount} dari ${archive.data.classCount} kelas lengkap.`;
  }

  return (
    <section
      aria-label="Ringkasan indikator utama"
      className="grid grid-cols-2 gap-3 min-[1081px]:grid-cols-4"
    >
      <MetricCard
        caption={programCaption(summary.programCount)}
        label="Program studi"
        testId="dashboard-program-count"
        value={summary.programCount}
      />
      <MetricCard
        caption={classCaption(summary.activeClassCount)}
        label="Kelas semester aktif"
        testId="dashboard-class-count"
        value={summary.activeClassCount}
      />
      <MetricCard
        caption={studentCaption(summary.activeStudentCount)}
        label="Mahasiswa aktif"
        testId="dashboard-student-count"
        value={summary.activeStudentCount}
      />
      <MetricCard
        caption={archiveCaption}
        label="Kelengkapan arsip (DHK & DHUN)"
        testId="dashboard-archive-percentage"
        value={percentage === null ? "—" : `${percentage}%`}
      />
    </section>
  );
}
