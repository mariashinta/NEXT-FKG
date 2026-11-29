"use client";

import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ProgramDto, ProgramInput } from "@/modules/master-data";
import { ProgramStudiDialog } from "./program-studi-dialog";
import type { ProgramStudiDialogState } from "./program-studi-dialog";
import { ProgramStudiListHeader } from "./program-studi-list-header";
import { ProgramStudiListState } from "./program-studi-list-state";
import { ProgramStudiLoading } from "./program-studi-loading";
import {
  filterPrograms,
  paginatePrograms,
  sortPrograms,
  syncProgramFiltersToUrl,
} from "./program-studi-list-utils";

const deleteBlockedMessage = "Program studi masih digunakan dan tidak dapat dihapus.";

export type ProgramStudiScreenProps = {
  initialPrograms: ProgramDto[];
  initialSearch?: string;
  initialLevel?: string;
  initialPage?: number;
  isLoading?: boolean;
  loadError?: string | null;
};

function getDialogKey(dialog: ProgramStudiDialogState): string {
  return dialog.kind === "form" ? `${dialog.kind}-${dialog.mode}` : dialog.kind;
}

export function ProgramStudiScreen({
  initialPrograms,
  initialSearch = "",
  initialLevel = "",
  initialPage = 1,
  isLoading = false,
  loadError = null,
}: ProgramStudiScreenProps): React.JSX.Element {
  const [programs, setPrograms] = useState<ProgramDto[]>(initialPrograms);
  const [search, setSearch] = useState(initialSearch);
  const [level, setLevel] = useState(initialLevel);
  const [page, setPage] = useState(initialPage);
  const [dialog, setDialog] = useState<ProgramStudiDialogState | null>(null);

  const filteredPrograms = useMemo(() => {
    return filterPrograms(programs, search, level);
  }, [level, programs, search]);

  const { currentPage, firstVisible, lastVisible, pageCount, visiblePrograms } = useMemo(
    () => paginatePrograms(filteredPrograms, page),
    [filteredPrograms, page],
  );

  useEffect(() => {
    if (isLoading) return;

    syncProgramFiltersToUrl(search, level, currentPage);
  }, [currentPage, isLoading, level, search]);

  function openCreate(): void {
    setDialog({ kind: "form", mode: "create" });
  }

  const openEdit = useCallback((program: ProgramDto): void => {
    setDialog({ kind: "form", mode: "edit", program });
  }, []);

  const openDetails = useCallback((program: ProgramDto): void => {
    setDialog({ kind: "details", program });
  }, []);

  const openDelete = useCallback((program: ProgramDto): void => {
    setDialog({ kind: "delete", program });
  }, []);

  function saveProgram(input: ProgramInput): void {
    const now = new Date().toISOString();

    const editingProgram =
      dialog?.kind === "form" && dialog.mode === "edit" ? dialog.program : null;

    const savedProgram: ProgramDto = {
      id: editingProgram?.id ?? crypto.randomUUID(),
      ...input,
      createdAt: editingProgram?.createdAt ?? now,
      updatedAt: now,
    };

    setPrograms((current) => {
      const otherPrograms = current.filter((program) => program.id !== savedProgram.id);

      return sortPrograms([...otherPrograms, savedProgram]);
    });
    setSearch("");
    setLevel("");
    setPage(1);
    setDialog(null);
  }

  function confirmDelete(): void {
    if (dialog?.kind === "delete") {
      setDialog({ ...dialog, error: deleteBlockedMessage });
    }
  }

  const showPagination = !loadError && visiblePrograms.length > 0;

  if (isLoading) return <ProgramStudiLoading />;

  return (
    <main className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Data master</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Program Studi</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Mode demo. Data di bawah ini adalah contoh, dan perubahan hilang saat halaman dimuat
            ulang.
          </p>
        </div>
        <button
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={openCreate}
          type="button"
        >
          <Plus aria-hidden="true" size={18} />
          Tambah program studi
        </button>
      </header>

      <section
        aria-label="Daftar program studi"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 sm:px-6">
          <ProgramStudiListHeader
            filteredCount={filteredPrograms.length}
            loadError={loadError}
            totalCount={programs.length}
          />

          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Cari kode atau nama program studi</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={17}
              />
              <input
                aria-label="Cari kode atau nama program studi"
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-700 focus:ring-4 focus:ring-teal-700/10"
                onChange={(event) => {
                  setSearch(event.currentTarget.value);
                  setPage(1);
                }}
                placeholder="Cari kode atau nama program studi"
                type="search"
                value={search}
              />
            </label>
            <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600 sm:w-52">
              <span className="sr-only">Filter jenjang</span>
              <select
                aria-label="Filter jenjang"
                className="w-full bg-transparent text-base text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                onChange={(event) => {
                  setLevel(event.currentTarget.value);
                  setPage(1);
                }}
                value={level}
              >
                <option value="">Semua jenjang</option>
                <option value="PPDGS">PPDGS</option>
                <option value="S2">S2</option>
                <option value="S3">S3</option>
              </select>
            </label>
          </div>
        </div>

        <ProgramStudiListState
          loadError={loadError}
          programs={programs}
          search={search}
          level={level}
          visiblePrograms={visiblePrograms}
          onDetails={openDetails}
          onEdit={openEdit}
          onRemove={openDelete}
        />

        {showPagination ? (
          <footer className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p aria-live="polite">
              Menampilkan {firstVisible}–{lastVisible} dari {filteredPrograms.length} program studi
            </p>
            <div className="flex items-center gap-3 self-end sm:self-auto">
              <span className="tabular-nums">
                Halaman {currentPage} dari {pageCount}
              </span>
              <button
                aria-label="Halaman sebelumnya"
                className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
                disabled={currentPage <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                type="button"
              >
                <ChevronLeft aria-hidden="true" size={18} />
              </button>
              <button
                aria-label="Halaman berikutnya"
                className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
                disabled={currentPage >= pageCount}
                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                type="button"
              >
                <ChevronRight aria-hidden="true" size={18} />
              </button>
            </div>
          </footer>
        ) : null}
      </section>

      {dialog ? (
        <ProgramStudiDialog
          key={getDialogKey(dialog)}
          dialog={dialog}
          onClose={() => setDialog(null)}
          onConfirmDelete={confirmDelete}
          onEdit={openEdit}
          onSave={saveProgram}
        />
      ) : null}
    </main>
  );
}
