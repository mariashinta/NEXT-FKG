"use client";

import { Plus, Search } from "lucide-react";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";
import type { ProgramChanges, ProgramDto, ProgramInput, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import {
  MasterDataHeader,
  masterDataCard,
  masterDataControl,
  masterDataPrimaryButton,
  masterDataSearchField,
  masterDataSearchInput,
  masterDataToolbar,
} from "../master-data-patterns";
import type { ProgramStudiDialogState } from "./program-studi-dialog";
import { ProgramStudiDialogHost } from "./program-studi-dialog-host";
import { ProgramStudiListState } from "./program-studi-list-state";
import { sortPrograms } from "./program-studi-list-utils";
import { ProgramStudiPagination } from "./program-studi-pagination";

const unavailableMessage = "Data program studi belum dapat diproses. Coba lagi.";

export type ProgramStudiScreenActions = {
  create: (input: ProgramInput) => Promise<Result<ProgramDto>>;
  update: (id: UUID, changes: ProgramChanges) => Promise<Result<ProgramDto>>;
  remove: (id: UUID) => Promise<Result<{ id: UUID }>>;
};

export type ProgramStudiScreenProps = {
  actions: ProgramStudiScreenActions;
  initialPrograms: ProgramDto[];
  initialPage: { limit: number; page: number; total: number };
  initialSearch?: string;
  initialLevel?: string;
  loadError?: string | null;
  onCommitted?: () => void;
};

type ProgramSnapshot = { source: ProgramDto[]; items: ProgramDto[] };

function selectedLevel(value: string): string {
  return value === "PPDGS" || value === "S2" || value === "S3" ? value : "";
}

function unavailable<T>(): Result<T> {
  return {
    ok: false,
    error: {
      code: "DEPENDENCY_UNAVAILABLE",
      message: unavailableMessage,
    },
  };
}

export function ProgramStudiScreen({
  actions,
  initialPrograms,
  initialPage,
  initialSearch = "",
  initialLevel = "",
  loadError = null,
  onCommitted,
}: ProgramStudiScreenProps): React.JSX.Element {
  const [programSnapshot, setProgramSnapshot] = useState<ProgramSnapshot | null>(null);
  const [dialog, setDialog] = useState<ProgramStudiDialogState | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [pendingProgramId, setPendingProgramId] = useState<UUID | null>(null);

  const [{ search, level, page }, setListQuery] = useQueryStates(
    {
      search: parseAsString.withDefault(initialSearch),
      level: parseAsString.withDefault(initialLevel),
      page: parseAsInteger.withDefault(initialPage.page),
    },
    { shallow: false, history: "replace" },
  );

  const availableLevel = selectedLevel(level);
  const pageCount = Math.max(1, Math.ceil(initialPage.total / initialPage.limit));
  const currentPage = Math.min(Math.max(page, 1), pageCount);
  const filtered = search.trim() !== "" || availableLevel !== "";

  const programs =
    programSnapshot?.source === initialPrograms ? programSnapshot.items : initialPrograms;

  useEffect(() => {
    if (level !== availableLevel || page !== currentPage) {
      void setListQuery({ level: availableLevel, page: currentPage });
    }
  }, [availableLevel, currentPage, level, page, setListQuery]);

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

  async function saveProgram(input: ProgramInput): Promise<void> {
    if (dialog?.kind !== "form") return;

    const submittedDialog = dialog;
    const editingProgram = dialog.mode === "edit" ? dialog.program : undefined;
    let result: Result<ProgramDto>;

    try {
      result = editingProgram
        ? await actions.update(editingProgram.id, input)
        : await actions.create(input);
    } catch {
      result = unavailable<ProgramDto>();
    }

    if (!result.ok) {
      setDialog((current) =>
        current === submittedDialog ? { ...submittedDialog, error: result.error.message } : current,
      );

      return;
    }

    const savedProgram = result.data;

    setProgramSnapshot((current) => {
      const currentItems = current?.source === initialPrograms ? current.items : initialPrograms;

      return {
        source: initialPrograms,
        items: sortPrograms([
          ...currentItems.filter((program) => program.id !== savedProgram.id),
          savedProgram,
        ]),
      };
    });
    setDialog((current) => (current === submittedDialog ? null : current));
    setAnnouncement(`${savedProgram.code} berhasil disimpan.`);
    void setListQuery({ search: savedProgram.code, level: "", page: 1 });
  }

  async function confirmDelete(): Promise<void> {
    if (dialog?.kind !== "delete" || pendingProgramId) return;

    const deletingDialog = dialog;
    setPendingProgramId(deletingDialog.program.id);

    try {
      const result = await actions.remove(deletingDialog.program.id);

      if (!result.ok) {
        setDialog((current) =>
          current === deletingDialog ? { ...deletingDialog, error: result.error.message } : current,
        );

        return;
      }

      setProgramSnapshot((current) => {
        const currentItems = current?.source === initialPrograms ? current.items : initialPrograms;

        return {
          source: initialPrograms,
          items: currentItems.filter((program) => program.id !== deletingDialog.program.id),
        };
      });
      setDialog((current) => (current === deletingDialog ? null : current));
      setAnnouncement(`${deletingDialog.program.code} berhasil dihapus.`);
      onCommitted?.();
    } catch {
      setDialog((current) =>
        current === deletingDialog ? { ...deletingDialog, error: unavailableMessage } : current,
      );
    } finally {
      setPendingProgramId(null);
    }
  }

  const showPagination = !loadError && programs.length > 0;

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
            onChange={(event) => void setListQuery({ search: event.currentTarget.value, page: 1 })}
            placeholder="Cari kode atau nama program studi"
            type="search"
            value={search}
          />
        </label>
        <select
          aria-label="Filter jenjang"
          className={`${masterDataControl} min-w-[145px]`}
          onChange={(event) => void setListQuery({ level: event.currentTarget.value, page: 1 })}
          value={availableLevel}
        >
          <option value="">Semua jenjang</option>
          <option value="PPDGS">PPDGS</option>
          <option value="S2">S2</option>
          <option value="S3">S3</option>
        </select>
      </div>

      <section
        aria-busy={pendingProgramId !== null}
        aria-label="Daftar program studi"
        className={masterDataCard}
      >
        <ProgramStudiListState
          filtered={filtered}
          loadError={loadError}
          onDetails={openDetails}
          onEdit={openEdit}
          onRemove={openDelete}
          visiblePrograms={programs}
        />

        {showPagination ? (
          <ProgramStudiPagination
            currentPage={currentPage}
            limit={initialPage.limit}
            onPageChange={(nextPage) => void setListQuery({ page: nextPage })}
            pageCount={pageCount}
            total={initialPage.total}
          />
        ) : null}
      </section>

      <p aria-live="polite" className="sr-only" role="status">
        {announcement}
      </p>

      <ProgramStudiDialogHost
        dialog={dialog}
        isPending={pendingProgramId !== null}
        onClose={() => setDialog(null)}
        onConfirmDelete={confirmDelete}
        onEdit={openEdit}
        onSave={saveProgram}
      />
    </main>
  );
}
