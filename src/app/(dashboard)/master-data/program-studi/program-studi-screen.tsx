"use client";

import { ChevronLeft, ChevronRight, Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ProgramInput } from "@/modules/master-data/schemas";
import type { ProgramDto } from "@/modules/master-data/types";
import { ProgramStudiDialog } from "./program-studi-dialog";
import type { ProgramStudiDialogState } from "./program-studi-dialog";

const PAGE_SIZE = 25;
const deleteBlockedMessage = "Program studi masih digunakan dan tidak dapat dihapus.";

export type ProgramStudiScreenProps = {
  initialPrograms: ProgramDto[];
  initialSearch?: string;
  initialLevel?: string;
  initialPage?: number;
  isLoading?: boolean;
  loadError?: string | null;
};

function sortPrograms(programs: ProgramDto[]): ProgramDto[] {
  return [...programs].sort(
    (left, right) => left.code.localeCompare(right.code) || left.id.localeCompare(right.id),
  );
}

function ProgramStudiLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" className="space-y-6">
      <p className="sr-only" role="status">
        Memuat daftar program studi
      </p>
      <div aria-hidden="true" className="h-9 w-56 animate-pulse rounded-lg bg-slate-200" />
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex gap-3 border-b border-slate-200 p-5">
          <div aria-hidden="true" className="h-11 flex-1 animate-pulse rounded-xl bg-slate-100" />
          <div aria-hidden="true" className="h-11 w-52 animate-pulse rounded-xl bg-slate-100" />
        </div>
        <div className="divide-y divide-slate-100 px-5">
          {Array.from({ length: 5 }, (_, index) => (
            <div className="flex items-center gap-5 py-5" key={index}>
              <div aria-hidden="true" className="h-4 w-24 animate-pulse rounded bg-slate-200" />
              <div aria-hidden="true" className="h-4 flex-1 animate-pulse rounded bg-slate-100" />
              <div
                aria-hidden="true"
                className="h-6 w-12 animate-pulse rounded-full bg-slate-100"
              />
              <div aria-hidden="true" className="h-4 w-10 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

function ProgramStudiTable({
  programs,
  onDetails,
  onEdit,
  onRemove,
}: {
  programs: ProgramDto[];
  onDetails: (program: ProgramDto) => void;
  onEdit: (program: ProgramDto) => void;
  onRemove: (program: ProgramDto) => void;
}): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-5 py-3.5" scope="col">
              Kode
            </th>
            <th className="px-5 py-3.5" scope="col">
              Nama program studi
            </th>
            <th className="px-5 py-3.5" scope="col">
              Jenjang
            </th>
            <th className="px-5 py-3.5 text-right" scope="col">
              Kapasitas
            </th>
            <th className="px-5 py-3.5 text-right" scope="col">
              Aksi
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {programs.map((program) => (
            <tr className="transition-colors hover:bg-slate-50/80" key={program.id}>
              <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">
                {program.code}
              </td>
              <td className="max-w-[28rem] px-5 py-4 text-slate-700">
                <span className="block min-w-0 break-words">{program.name}</span>
              </td>
              <td className="px-5 py-4">
                <span className="inline-flex rounded-full border border-teal-100 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                  {program.level}
                </span>
              </td>
              <td className="whitespace-nowrap px-5 py-4 text-right tabular-nums text-slate-700">
                {program.defaultCapacity}
              </td>
              <td className="px-5 py-4">
                <div className="flex justify-end gap-1">
                  <button
                    aria-label={`Lihat ${program.code}`}
                    className="grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    onClick={() => onDetails(program)}
                    title="Lihat rincian"
                    type="button"
                  >
                    <Eye aria-hidden="true" size={17} />
                  </button>
                  <button
                    aria-label={`Ubah ${program.code}`}
                    className="grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    onClick={() => onEdit(program)}
                    title="Ubah program studi"
                    type="button"
                  >
                    <Pencil aria-hidden="true" size={17} />
                  </button>
                  <button
                    aria-label={`Hapus ${program.code}`}
                    className="grid size-9 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                    onClick={() => onRemove(program)}
                    title="Hapus program studi"
                    type="button"
                  >
                    <Trash2 aria-hidden="true" size={17} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProgramStudiListHeader({
  filteredCount,
  totalCount,
  loadError,
}: {
  filteredCount: number;
  totalCount: number;
  loadError: string | null;
}): React.JSX.Element {
  if (loadError) {
    return <h2 className="text-base font-semibold text-slate-950">Semua program studi</h2>;
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold text-slate-950">Semua program studi</h2>
        <p className="mt-1 text-sm text-slate-500">{filteredCount} program studi terdaftar</p>
      </div>
      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
        {totalCount} total
      </span>
    </div>
  );
}

function filterPrograms(programs: ProgramDto[], search: string, level: string): ProgramDto[] {
  const query = search.trim().toLocaleLowerCase("id");

  return sortPrograms(
    programs.filter((program) => {
      const matchesSearch =
        !query ||
        program.code.toLocaleLowerCase("id").includes(query) ||
        program.name.toLocaleLowerCase("id").includes(query);

      const matchesLevel = !level || program.level === level;

      return matchesSearch && matchesLevel;
    }),
  );
}

function paginatePrograms(programs: ProgramDto[], page: number) {
  const pageCount = Math.max(1, Math.ceil(programs.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(page, 1), pageCount);
  const visiblePrograms = programs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return {
    currentPage,
    firstVisible: programs.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1,
    lastVisible: Math.min(currentPage * PAGE_SIZE, programs.length),
    pageCount,
    visiblePrograms,
  };
}

function syncProgramFiltersToUrl(search: string, level: string, currentPage: number): void {
  const params = new URLSearchParams();

  if (search.trim()) params.set("search", search.trim());

  if (level) params.set("level", level);

  if (currentPage > 1) params.set("page", String(currentPage));

  const query = params.toString();
  const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;

  window.history.replaceState(window.history.state, "", nextUrl);
}

type ProgramListStateProps = {
  loadError: string | null;
  programs: ProgramDto[];
  search: string;
  level: string;
  visiblePrograms: ProgramDto[];
  onDetails: (program: ProgramDto) => void;
  onEdit: (program: ProgramDto) => void;
  onRemove: (program: ProgramDto) => void;
};

function renderProgramListState({
  loadError,
  programs,
  search,
  level,
  visiblePrograms,
  onDetails,
  onEdit,
  onRemove,
}: ProgramListStateProps): React.JSX.Element {
  if (loadError) {
    return (
      <div
        className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        role="alert"
      >
        {loadError}
      </div>
    );
  }

  if (visiblePrograms.length === 0) {
    const noPrograms = programs.length === 0 && search.length === 0 && level.length === 0;

    return (
      <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
        <div
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-2xl bg-teal-50 text-teal-800"
        >
          <Search size={20} />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">
          {noPrograms ? "Belum ada program studi." : "Program studi tidak ditemukan."}
        </h2>
        <p className="mt-1 max-w-md text-sm leading-6 text-slate-600">
          {noPrograms
            ? "Tambahkan program studi untuk mulai mengelola data master."
            : "Ubah kata kunci atau jenjang pencarian, lalu coba lagi."}
        </p>
      </div>
    );
  }

  return (
    <ProgramStudiTable
      onDetails={onDetails}
      onEdit={onEdit}
      onRemove={onRemove}
      programs={visiblePrograms}
    />
  );
}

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
    syncProgramFiltersToUrl(search, level, currentPage);
  }, [currentPage, level, search]);

  function openCreate(): void {
    setDialog({ kind: "form", mode: "create" });
  }

  function openEdit(program: ProgramDto): void {
    setDialog({ kind: "form", mode: "edit", program });
  }

  function openDetails(program: ProgramDto): void {
    setDialog({ kind: "details", program });
  }

  function openDelete(program: ProgramDto): void {
    setDialog({ kind: "delete", program });
  }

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
            Kelola program pendidikan PPDGS, Magister, dan Doktoral.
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

        {renderProgramListState({
          loadError,
          programs,
          search,
          level,
          visiblePrograms,
          onDetails: openDetails,
          onEdit: openEdit,
          onRemove: openDelete,
        })}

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
