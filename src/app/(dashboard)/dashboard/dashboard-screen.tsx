import type { OperationalSummary } from "@/modules/dashboard";
import { DashboardArchiveCard } from "./dashboard-archive-card";
import { DashboardClassShortcutCard } from "./dashboard-class-shortcut-card";
import type { DashboardClassShortcutProps } from "./dashboard-class-shortcut-card";
import { DashboardClassesCard } from "./dashboard-classes-card";
import { formatDashboardUpdatedAt } from "./dashboard-format";
import { DashboardMetrics } from "./dashboard-metrics";
import { DashboardReloadButton } from "./dashboard-reload-button";

type DashboardScreenBase = {
  classShortcut: DashboardClassShortcutProps;
};

export type DashboardScreenProps = DashboardScreenBase &
  ({ summary: OperationalSummary; loadError?: null } | { loadError: string });

function DashboardHeader({ updatedAt }: { updatedAt?: string }): React.JSX.Element {
  return (
    <header className="flex flex-col gap-[18px] nav:flex-row nav:items-end nav:justify-between">
      <div className="min-w-0">
        <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-[#2f6d99]">
          Ringkasan operasional
        </p>
        <h1 className="mt-1.5 font-heading text-[23px] font-extrabold leading-[1.2] tracking-[-0.8px] text-ink nav:text-[30px]">
          Dasbor
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-5 text-muted">
          Pantau kegiatan akademik semester aktif.
        </p>
      </div>

      {updatedAt ? (
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-md bg-[#eef3f7] px-2 py-1 text-[9px] font-bold text-[#506477]"
            data-testid="dashboard-updated-at"
          >
            Data diperbarui {formatDashboardUpdatedAt(updatedAt)}
          </span>
          <DashboardReloadButton label="Muat ulang ringkasan" />
        </div>
      ) : null}
    </header>
  );
}

function DashboardLoadError({ message }: { message: string }): React.JSX.Element {
  return (
    <section
      aria-labelledby="dashboard-load-error-heading"
      className="rounded-card border border-danger/25 bg-danger-soft p-5"
      role="alert"
    >
      <h2 className="font-heading text-lg font-bold text-ink" id="dashboard-load-error-heading">
        Ringkasan dasbor belum dapat dimuat.
      </h2>
      <p className="mt-2 text-sm leading-6 text-danger">{message}</p>
      <div className="mt-4">
        <DashboardReloadButton label="Coba lagi" />
      </div>
    </section>
  );
}

export function DashboardScreen(props: DashboardScreenProps): React.JSX.Element {
  if (!("summary" in props)) {
    return (
      <main className="space-y-4">
        <DashboardHeader />
        <DashboardLoadError message={props.loadError} />
        <DashboardClassShortcutCard {...props.classShortcut} />
      </main>
    );
  }

  const { summary } = props;

  return (
    <main className="space-y-3.5">
      <DashboardHeader updatedAt={summary.updatedAt} />
      <DashboardMetrics summary={summary} />
      <DashboardClassShortcutCard {...props.classShortcut} />
      <div className="grid grid-cols-1 gap-3.5 min-[1081px]:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <DashboardClassesCard classes={summary.classes} />
        <DashboardArchiveCard archive={summary.archive} />
      </div>
    </main>
  );
}
