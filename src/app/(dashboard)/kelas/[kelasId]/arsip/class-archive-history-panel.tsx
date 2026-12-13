"use client";

import { Search } from "lucide-react";
import type { ArchiveEntry, UUID } from "@/modules/archive/client";
import {
  classCard,
  classControl,
  classFooter,
  classTableHeadCell,
  classTableCell,
  classTableRow,
} from "../../class-patterns";
import {
  formatArchiveFileSize,
  formatArchiveKindLabel,
  formatArchiveTimestamp,
} from "./class-archive-helpers";
import {
  DeleteFeedbackBanner,
  HistoryRowActions,
  PendingDeleteBanners,
} from "./class-archive-history-banners";
import type {
  ArchiveFeedback,
  ArchiveKindFilter,
  PendingArchiveDelete,
} from "./class-archive-types";

type ClassArchiveHistoryPanelProps = {
  entries: ArchiveEntry[];
  totalEntryCount: number;
  kindFilter: ArchiveKindFilter;
  deleteFeedback?: ArchiveFeedback | null;
  pendingDeletes?: PendingArchiveDelete[];
  checkingDeleteRequestId?: UUID | null;
  canCheckOperation?: boolean;
  onKindFilterChange: (filter: ArchiveKindFilter) => void;
  onPreviewEntry?: (entry: ArchiveEntry) => void;
  onRequestDeleteEntry?: (entry: ArchiveEntry) => void;
  onCheckPendingDelete?: (requestId: UUID) => Promise<void>;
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
  deleteFeedback = null,
  pendingDeletes = [],
  checkingDeleteRequestId = null,
  canCheckOperation = false,
  onKindFilterChange,
  onPreviewEntry,
  onRequestDeleteEntry,
  onCheckPendingDelete,
}: ClassArchiveHistoryPanelProps): React.JSX.Element {
  const emptyText = emptyHistoryCopyByFilter[kindFilter];
  const hasActions = Boolean(onPreviewEntry || onRequestDeleteEntry);
  const pendingArchiveIds = new Set(pendingDeletes.map((item) => item.archiveId.toLowerCase()));

  return (
    <section aria-labelledby="class-archive-history-heading" className={classCard}>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line px-[18px] py-[13px]">
        <div className="min-w-0">
          <h2
            className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
            id="class-archive-history-heading"
          >
            Riwayat dokumen terunggah
          </h2>
          <p className="mt-1 text-[10px] text-muted">
            Setiap unggahan disimpan sebagai riwayat baru.
          </p>
        </div>

        <div className="grid w-full gap-1.5 sm:w-56">
          <label className="text-[11px] font-bold text-[#506174]" htmlFor="archive-kind-filter">
            Filter jenis dokumen
          </label>
          <select
            className={classControl}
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

      <div className="space-y-3 px-[18px] py-[13px]">
        <PendingDeleteBanners
          canCheckOperation={canCheckOperation}
          checkingDeleteRequestId={checkingDeleteRequestId}
          onCheckPendingDelete={onCheckPendingDelete}
          pendingDeletes={pendingDeletes}
        />

        <DeleteFeedbackBanner feedback={deleteFeedback} />

        {entries.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <div
              aria-hidden="true"
              className="mx-auto grid size-[42px] place-items-center rounded-[13px] bg-[#edf3f7] text-[#7890a4]"
            >
              <Search size={20} />
            </div>
            <h3 className="mt-3 font-heading text-[13px] font-bold text-ink">{emptyText.title}</h3>
            <p className="mx-auto mt-1.5 max-w-md text-[10px] leading-5 text-muted">
              {emptyText.detail}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table
              aria-label="Riwayat dokumen terunggah"
              className="w-full min-w-[44rem] border-collapse text-left"
            >
              <thead>
                <tr>
                  <th className={classTableHeadCell} scope="col">
                    Jenis dokumen
                  </th>
                  <th className={classTableHeadCell} scope="col">
                    Nama berkas
                  </th>
                  <th className={classTableHeadCell} scope="col">
                    Tanggal unggah
                  </th>
                  <th className={classTableHeadCell} scope="col">
                    Ukuran
                  </th>
                  <th className={classTableHeadCell} scope="col">
                    Status
                  </th>
                  {hasActions ? (
                    <th className={`${classTableHeadCell} text-right`} scope="col">
                      Aksi
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const isPendingDelete = pendingArchiveIds.has(entry.id.toLowerCase());

                  return (
                    <tr className={classTableRow} key={entry.id}>
                      <td className={`${classTableCell} whitespace-nowrap font-bold text-navy`}>
                        {formatArchiveKindLabel(entry.kind)}
                      </td>
                      <td
                        className={`${classTableCell} whitespace-normal font-semibold [overflow-wrap:anywhere]`}
                      >
                        {entry.fileName}
                      </td>
                      <td className={`${classTableCell} whitespace-nowrap`}>
                        {formatArchiveTimestamp(entry.createdAt)}
                      </td>
                      <td className={`${classTableCell} whitespace-nowrap`}>
                        {formatArchiveFileSize(entry.fileSize)}
                      </td>
                      <td className={classTableCell}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-full bg-ok-soft px-2 py-1 text-[9px] font-extrabold text-ok">
                            <span
                              aria-hidden="true"
                              className="size-[5px] rounded-full bg-current"
                            />
                            Sudah Unggah
                          </span>
                          {isPendingDelete ? (
                            <span className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-full bg-warn-soft px-2 py-1 text-[9px] font-extrabold text-warn">
                              <span
                                aria-hidden="true"
                                className="size-[5px] rounded-full bg-current"
                              />
                              Penghapusan diperiksa
                            </span>
                          ) : null}
                        </div>
                      </td>
                      {hasActions ? (
                        <HistoryRowActions
                          disabled={isPendingDelete}
                          entry={entry}
                          onPreviewEntry={onPreviewEntry}
                          onRequestDeleteEntry={onRequestDeleteEntry}
                        />
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={classFooter}>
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
