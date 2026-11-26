"use client";

import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import type { Result } from "@/modules/shared";
import type { ProgramDto, ProgramInput, UUID } from "@/modules/master-data";
import { ProgramStudiDialog } from "./program-studi-dialog";
import type { ProgramStudiDialogState } from "./program-studi-dialog";
import { ProgramStudiFilterForm } from "./program-studi-filter-form";
import { ProgramStudiListHeader } from "./program-studi-list-header";
import { ProgramStudiListState } from "./program-studi-list-state";
import { ProgramStudiLoading } from "./program-studi-loading";
import { ProgramStudiPagination } from "./program-studi-pagination";
import { sortPrograms } from "./program-studi-list-utils";

const detailsErrorMessage = "Rincian program studi belum dapat dimuat. Coba lagi.";

type ProgramSnapshot = { base: ProgramDto[]; items: ProgramDto[] };

type CountSnapshot = { base: ProgramDto[]; count: number };

export type ProgramStudiScreenActions = {
  get: (id: UUID) => Promise<Result<ProgramDto>>;
  save: (program: ProgramDto | undefined, input: ProgramInput) => Promise<Result<ProgramDto>>;
  remove: (id: UUID) => Promise<Result<{ id: UUID }>>;
};

export type ProgramStudiScreenProps = {
  actions: ProgramStudiScreenActions;
  initialPrograms: ProgramDto[];
  initialSearch?: string;
  initialLevel?: string;
  initialPage?: number;
  pageSize?: number;
  totalPrograms?: number;
  isLoading?: boolean;
  loadError?: string | null;
};

function programsForSnapshot(
  snapshot: ProgramSnapshot | null,
  serverPrograms: ProgramDto[],
): ProgramDto[] {
  if (snapshot?.base === serverPrograms) return snapshot.items;

  return serverPrograms;
}

function countForSnapshot(
  snapshot: CountSnapshot | null,
  serverPrograms: ProgramDto[],
  serverCount: number,
): number {
  if (snapshot?.base === serverPrograms) return snapshot.count;

  return serverCount;
}

function getDialogKey(dialog: ProgramStudiDialogState): string {
  return dialog.kind === "form" ? `${dialog.kind}-${dialog.mode}` : dialog.kind;
}

type ProgramStudiDialogHostProps = {
  dialog: ProgramStudiDialogState | null;
  onClose: () => void;
  onEdit: (program: ProgramDto) => void;
  onConfirmDelete: (id: UUID) => Promise<Result<{ id: UUID }>>;
  onSave: (input: ProgramInput) => Promise<Result<ProgramDto>>;
};

function ProgramStudiDialogHost({
  dialog,
  onClose,
  onEdit,
  onConfirmDelete,
  onSave,
}: ProgramStudiDialogHostProps): React.JSX.Element | null {
  if (!dialog) return null;

  return (
    <ProgramStudiDialog
      key={getDialogKey(dialog)}
      dialog={dialog}
      onClose={onClose}
      onConfirmDelete={onConfirmDelete}
      onEdit={onEdit}
      onSave={onSave}
    />
  );
}

export function ProgramStudiScreen({
  actions,
  initialPrograms,
  initialSearch = "",
  initialLevel = "",
  initialPage = 1,
  pageSize = 25,
  totalPrograms = initialPrograms.length,
  isLoading = false,
  loadError = null,
}: ProgramStudiScreenProps): React.JSX.Element {
  const [programSnapshot, setProgramSnapshot] = useState<ProgramSnapshot | null>(null);
  const [countSnapshot, setCountSnapshot] = useState<CountSnapshot | null>(null);
  const [dialog, setDialog] = useState<ProgramStudiDialogState | null>(null);
  const detailsRequest = useRef(0);

  const programs = programsForSnapshot(programSnapshot, initialPrograms);

  const totalCount = countForSnapshot(countSnapshot, initialPrograms, totalPrograms);

  function openCreate(): void {
    setDialog({ kind: "form", mode: "create" });
  }

  function openEdit(program: ProgramDto): void {
    setDialog({ kind: "form", mode: "edit", program });
  }

  function openDetails(program: ProgramDto): void {
    const requestId = detailsRequest.current + 1;
    detailsRequest.current = requestId;
    setDialog({ kind: "details", program, isLoading: true });

    void actions
      .get(program.id)
      .then((result) => {
        if (detailsRequest.current !== requestId) return;

        setDialog((current) => {
          if (current?.kind !== "details" || current.program.id !== program.id) return current;

          return result.ok
            ? { kind: "details", program: result.data }
            : { kind: "details", program, error: result.error.message };
        });
      })
      .catch(() => {
        if (detailsRequest.current !== requestId) return;

        setDialog((current) =>
          current?.kind === "details" && current.program.id === program.id
            ? { kind: "details", program, error: detailsErrorMessage }
            : current,
        );
      });
  }

  function openDelete(program: ProgramDto): void {
    setDialog({ kind: "delete", program });
  }

  function closeDialog(): void {
    detailsRequest.current += 1;
    setDialog(null);
  }

  async function saveProgram(input: ProgramInput): Promise<Result<ProgramDto>> {
    const submittedDialog = dialog;

    const editingProgram =
      submittedDialog?.kind === "form" && submittedDialog.mode === "edit"
        ? submittedDialog.program
        : undefined;

    const result = await actions.save(editingProgram, input);

    if (!result.ok) return result;

    const otherPrograms = programs.filter((program) => program.id !== result.data.id);
    const savedPrograms = sortPrograms([...otherPrograms, result.data]).slice(0, pageSize);
    const nextCount = totalCount + (editingProgram ? 0 : 1);
    setProgramSnapshot({ base: initialPrograms, items: savedPrograms });
    setCountSnapshot({ base: initialPrograms, count: nextCount });
    setDialog((current) => (current === submittedDialog ? null : current));

    return result;
  }

  async function confirmDelete(id: UUID): Promise<Result<{ id: UUID }>> {
    const result = await actions.remove(id);

    if (result.ok) {
      setProgramSnapshot({
        base: initialPrograms,
        items: programs.filter((program) => program.id !== result.data.id),
      });
      setCountSnapshot({ base: initialPrograms, count: Math.max(0, totalCount - 1) });
    }

    return result;
  }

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
          <ProgramStudiListHeader totalCount={totalCount} loadError={loadError} />
          <ProgramStudiFilterForm initialLevel={initialLevel} initialSearch={initialSearch} />
        </div>

        <ProgramStudiListState
          loadError={loadError}
          programs={programs}
          search={initialSearch}
          level={initialLevel}
          visiblePrograms={programs}
          onDetails={openDetails}
          onEdit={openEdit}
          onRemove={openDelete}
        />

        <ProgramStudiPagination
          currentPage={initialPage}
          level={initialLevel}
          pageSize={pageSize}
          search={initialSearch}
          totalCount={loadError ? 0 : totalCount}
        />
      </section>

      <ProgramStudiDialogHost
        dialog={dialog}
        onClose={closeDialog}
        onEdit={openEdit}
        onConfirmDelete={confirmDelete}
        onSave={saveProgram}
      />
    </main>
  );
}
