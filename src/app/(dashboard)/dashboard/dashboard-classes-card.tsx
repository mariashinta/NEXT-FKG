import Link from "next/link";
import { formatArchiveStatusLabel, type ArchiveStatus } from "@/modules/archive/client";
import type { OperationalSummary } from "@/modules/dashboard";

type ClassesResult = OperationalSummary["classes"];

type ArchiveBadge = {
  label: string;
  className: string;
  title: string;
};

function classArchiveBadge(dhk: ArchiveStatus | null, dhun: ArchiveStatus | null): ArchiveBadge {
  if (dhk === null || dhun === null) {
    return {
      label: "Belum tersedia",
      className: "bg-danger-soft text-danger",
      title: "Status arsip belum dapat dimuat.",
    };
  }

  const title = `DHK: ${formatArchiveStatusLabel(dhk)}. DHUN: ${formatArchiveStatusLabel(dhun)}.`;

  if (dhk === "sudah_unggah" && dhun === "sudah_unggah") {
    return { label: "Lengkap", className: "bg-ok-soft text-ok", title };
  }

  if (dhk === "sudah_unggah" || dhun === "sudah_unggah") {
    return { label: "Sebagian", className: "bg-warn-soft text-warn", title };
  }

  return { label: "Menunggu", className: "bg-[#f0f3f6] text-[#8793a0]", title };
}

function ClassesEmpty(): React.JSX.Element {
  return (
    <div className="px-4 py-10 text-center" data-testid="dashboard-classes-empty">
      <p className="text-sm font-semibold text-ink">Belum ada kelas pada semester aktif.</p>
      <p className="mt-1 text-xs leading-5 text-muted">
        Tambahkan kelas pada Manajemen Kelas untuk melihat ringkasannya di sini.
      </p>
    </div>
  );
}

function ClassesError({ message }: { message: string }): React.JSX.Element {
  return (
    <p
      className="mx-4 mb-4 mt-3 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
      data-testid="dashboard-classes-error"
      role="alert"
    >
      {message}
    </p>
  );
}

function ClassesArchiveStatusError(): React.JSX.Element {
  return (
    <p
      className="mx-4 mb-4 mt-3 rounded-xl border border-warn/25 bg-warn-soft px-3 py-2 text-xs font-medium text-warn"
      data-testid="dashboard-class-archive-error"
      role="alert"
    >
      Status arsip per kelas belum dapat dimuat. Muat ulang ringkasan untuk mencoba lagi.
    </p>
  );
}

function hasUnavailableArchiveStatus(rows: Extract<ClassesResult, { ok: true }>["data"]): boolean {
  return rows.some((row) => row.dhk === null || row.dhun === null);
}

function ClassesTable({
  rows,
}: {
  rows: Extract<ClassesResult, { ok: true }>["data"];
}): React.JSX.Element {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[600px] border-collapse text-left">
        <thead className="bg-[#fcfdfe] text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#8290a0]">
          <tr>
            <th className="px-3 py-2.5" scope="col">
              Kelas &amp; Angkatan
            </th>
            <th className="px-3 py-2.5" scope="col">
              Mata kuliah
            </th>
            <th className="px-3 py-2.5" scope="col">
              Program studi
            </th>
            <th className="px-3 py-2.5" scope="col">
              PJMK
            </th>
            <th className="px-3 py-2.5 text-right" scope="col">
              Peserta
            </th>
            <th className="px-3 py-2.5" scope="col">
              Arsip
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const badge = classArchiveBadge(row.dhk, row.dhun);

            return (
              <tr
                className="border-b border-[#edf1f4] text-[11px] last:border-b-0 hover:bg-[#fbfcfd]"
                data-testid="dashboard-class-row"
                key={row.id}
              >
                <th className="px-3 py-3 font-bold text-navy" scope="row">
                  <Link
                    className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue hover:underline"
                    href={`/kelas/${row.id}`}
                  >
                    {row.name}
                  </Link>
                </th>
                <td className="px-3 py-3 text-ink">{row.courseName}</td>
                <td className="px-3 py-3 text-ink">{row.programName}</td>
                <td className="px-3 py-3 text-ink">
                  {row.pjmkName ?? <span className="text-muted">Belum ditetapkan</span>}
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-ink">
                  {row.activeStudentCount}
                </td>
                <td className="px-3 py-3">
                  <span
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-extrabold ${badge.className}`}
                    title={badge.title}
                  >
                    {badge.label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function DashboardClassesCard({ classes }: { classes: ClassesResult }): React.JSX.Element {
  return (
    <section
      aria-labelledby="dashboard-classes-heading"
      className="min-w-0 overflow-hidden rounded-card border border-line bg-surface shadow-card"
      data-testid="dashboard-classes-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h2
            className="font-heading text-sm font-bold tracking-[-0.2px] text-ink"
            id="dashboard-classes-heading"
          >
            Kelas semester aktif
          </h2>
          <p className="mt-1 text-[10px] text-muted">
            Kelas, angkatan, dan status dokumen operasional
          </p>
        </div>
        <Link
          className="inline-flex items-center rounded-lg border border-line px-2.5 py-1.5 text-[10px] font-bold text-navy transition hover:bg-[#f7fafc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
          href="/kelas"
        >
          Lihat semua →
        </Link>
      </div>

      {!classes.ok ? (
        <ClassesError message={classes.error.message} />
      ) : classes.data.length === 0 ? (
        <ClassesEmpty />
      ) : (
        <>
          {hasUnavailableArchiveStatus(classes.data) ? <ClassesArchiveStatusError /> : null}
          <ClassesTable rows={classes.data} />
        </>
      )}
    </section>
  );
}
