"use client";

import type { ArchiveEntry } from "@/modules/archive";
import {
  formatArchiveFileSize,
  formatArchiveKindLabel,
  formatArchiveTimestamp,
} from "./class-archive-helpers";
import type { ArchiveKindFilter } from "./class-archive-types";

type ClassArchiveHistoryPanelProps = {
  entries: ArchiveEntry[];
  totalEntryCount: number;
  kindFilter: ArchiveKindFilter;
  onKindFilterChange: (filter: ArchiveKindFilter) => void;
};

type EmptyHistoryCopy = {
  title: string;
  detail: string;
};

const emptyHistoryCopyByFilter = {
  dhk: {
    title: "Belum ada dokumen DHK untuk kelas ini.",
    detail: "Unggah dokumen DHK untuk memulai riwayat jenis ini.",
  },
  dhun: {
    title: "Belum ada dokumen DHUN untuk kelas ini.",
    detail: "Unggah dokumen DHUN untuk memulai riwayat jenis ini.",
  },
  semua: {
    title: "Belum ada dokumen arsip untuk kelas ini.",
    detail: "Unggah dokumen DHK atau DHUN untuk memulai riwayat kelas.",
  },
} as const satisfies Record<ArchiveKindFilter, EmptyHistoryCopy>;

export function ClassArchiveHistoryPanel({
  entries,
  totalEntryCount,
  kindFilter,
  onKindFilterChange,
}: ClassArchiveHistoryPanelProps): React.JSX.Element {
  const emptyText = emptyHistoryCopyByFilter[kindFilter];

  return (
    <section
      aria-labelledby="class-archive-history-heading"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-slate-950" id="class-archive-history-heading">
            Riwayat dokumen terunggah
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Setiap unggahan disimpan sebagai riwayat baru.
          </p>
        </div>

        <div className="grid gap-1.5 sm:w-56">
          <label className="text-xs font-semibold text-slate-700" htmlFor="archive-kind-filter">
            Filter jenis dokumen
          </label>
          <select
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
            id="archive-kind-filter"
            onChange={(event) => {
              const value = event.currentTarget.value;
              onKindFilterChange(value === "dhk" || value === "dhun" ? value : "semua");
            }}
            value={kindFilter}
          >
            <option value="semua">Semua jenis dokumen</option>
            <option value="dhk">DHK</option>
            <option value="dhun">DHUN</option>
          </select>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-xl bg-slate-50 px-4 py-8 text-center">
          <p className="text-sm font-semibold text-slate-800">{emptyText.title}</p>
          <p className="mt-1 text-sm text-slate-600">{emptyText.detail}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table
            aria-label="Riwayat dokumen terunggah"
            className="w-full min-w-[36rem] text-left text-sm"
          >
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3" scope="col">
                  Jenis dokumen
                </th>
                <th className="px-4 py-3" scope="col">
                  Nama berkas
                </th>
                <th className="px-4 py-3" scope="col">
                  Tanggal unggah
                </th>
                <th className="px-4 py-3" scope="col">
                  Ukuran
                </th>
                <th className="px-4 py-3" scope="col">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <tr className="text-slate-700" key={entry.id}>
                  <td className="px-4 py-3 font-semibold text-slate-950">
                    {formatArchiveKindLabel(entry.kind)}
                  </td>
                  <td className="max-w-xs break-all px-4 py-3 font-medium text-slate-900">
                    {entry.fileName}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatArchiveTimestamp(entry.createdAt)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatArchiveFileSize(entry.fileSize)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                      Sudah Unggah
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {kindFilter === "semua"
            ? `${entries.length} dokumen`
            : `${entries.length} dari ${totalEntryCount} dokumen`}
        </span>
        <span>Riwayat terbaru ditampilkan lebih dulu</span>
      </div>
    </section>
  );
}
