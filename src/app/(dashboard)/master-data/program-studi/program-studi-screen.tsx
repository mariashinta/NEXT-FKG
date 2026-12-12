"use client";

import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ProgramDto, ProgramInput } from "@/modules/master-data";
import {
  MasterDataHeader,
  MasterDataNotice,
  masterDataCard,
  masterDataControl,
  masterDataFooter,
  masterDataPageButton,
  masterDataPrimaryButton,
  masterDataSearchField,
  masterDataSearchInput,
  masterDataToolbar,
} from "../master-data-patterns";
import { ProgramStudiDialog } from "./program-studi-dialog";
import type { ProgramStudiDialogState } from "./program-studi-dialog";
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
    <main className="space-y-[13px]">
      <MasterDataHeader
        action={
          <button className={masterDataPrimaryButton} onClick={openCreate} type="button">
            <Plus aria-hidden="true" size={15} />
            Tambah program studi
          </button>
        }
        description="Kelola program pendidikan PPDGS, Magister, dan Doktoral."
        title="Program Studi"
      />

      <MasterDataNotice>
        Mode demo. Data di bawah ini adalah contoh, dan perubahan hilang saat halaman dimuat ulang.
      </MasterDataNotice>

      <div className={masterDataToolbar}>
        <label className={masterDataSearchField}>
          <span className="sr-only">Cari kode atau nama program studi</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-[#9aa7b4]"
            size={15}
          />
          <input
            aria-label="Cari kode atau nama program studi"
            className={masterDataSearchInput}
            onChange={(event) => {
              setSearch(event.currentTarget.value);
              setPage(1);
            }}
            placeholder="Cari kode atau nama program studi"
            type="search"
            value={search}
          />
        </label>
        <select
          aria-label="Filter jenjang"
          className={`${masterDataControl} min-w-[145px]`}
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
      </div>

      <section aria-label="Daftar program studi" className={masterDataCard}>
        <ProgramStudiListState
          level={level}
          loadError={loadError}
          onDetails={openDetails}
          onEdit={openEdit}
          onRemove={openDelete}
          programs={programs}
          search={search}
          visiblePrograms={visiblePrograms}
        />

        {showPagination ? (
          <footer className={masterDataFooter}>
            <p aria-live="polite">
              Menampilkan {firstVisible}–{lastVisible} dari {filteredPrograms.length} program studi
            </p>
            <div className="flex items-center gap-2">
              <span className="tabular-nums">
                Halaman {currentPage} dari {pageCount}
              </span>
              <button
                aria-label="Halaman sebelumnya"
                className={masterDataPageButton}
                disabled={currentPage <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                type="button"
              >
                <ChevronLeft aria-hidden="true" size={15} />
              </button>
              <button
                aria-label="Halaman berikutnya"
                className={masterDataPageButton}
                disabled={currentPage >= pageCount}
                onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                type="button"
              >
                <ChevronRight aria-hidden="true" size={15} />
              </button>
            </div>
          </footer>
        ) : null}
      </section>

      {dialog ? (
        <ProgramStudiDialog
          dialog={dialog}
          key={getDialogKey(dialog)}
          onClose={() => setDialog(null)}
          onConfirmDelete={confirmDelete}
          onEdit={openEdit}
          onSave={saveProgram}
        />
      ) : null}
    </main>
  );
}
