"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import type { SemesterChanges, SemesterDto, SemesterInput, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import {
  MasterDataEmptyState,
  MasterDataHeader,
  MasterDataNotice,
  masterDataCard,
  masterDataFooter,
  masterDataPageButton,
  masterDataPrimaryButton,
} from "../master-data-patterns";
import { SemesterDialog } from "./semester-dialog";
import type { SemesterDialogState } from "./semester-dialog";
import { semesterLabel, sortSemesters } from "./semester-list-utils";
import { SemesterTable } from "./semester-table";

export type SemesterScreenActions = {
  create: (input: SemesterInput) => Promise<Result<SemesterDto>>;
  update: (id: UUID, changes: SemesterChanges) => Promise<Result<SemesterDto>>;
  remove: (id: UUID) => Promise<Result<{ id: UUID }>>;
  setActive: (id: UUID, active: boolean) => Promise<Result<SemesterDto>>;
};

type SemesterScreenProps = {
  actions: SemesterScreenActions;
  initialError?: string;
  initialSemesters: SemesterDto[];
  initialPage: { page: number; limit: number; total: number };
};

const unavailableMessage = "Semester belum dapat diproses. Coba lagi nanti.";

function editedSemester(dialog: SemesterDialogState | null): SemesterDto | undefined {
  if (dialog?.kind !== "form" || dialog.mode !== "edit") return undefined;

  return dialog.semester;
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

export function SemesterScreen({
  actions,
  initialError,
  initialSemesters,
  initialPage,
}: SemesterScreenProps): React.JSX.Element {
  const semesters = sortSemesters(initialSemesters);
  const [dialog, setDialog] = useState<SemesterDialogState | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [actionError, setActionError] = useState<string>();
  const [pendingSemesterId, setPendingSemesterId] = useState<UUID | null>(null);
  const addSemesterRef = useRef<HTMLButtonElement>(null);
  const activeCount = semesters.filter((semester) => semester.active).length;
  const pageCount = Math.max(1, Math.ceil(initialPage.total / initialPage.limit));

  function openCreate(): void {
    setDialog({ kind: "form", mode: "create" });
  }

  function openEdit(semester: SemesterDto): void {
    setDialog({ kind: "form", mode: "edit", semester });
  }

  function openDelete(semester: SemesterDto): void {
    setDialog({ kind: "delete", semester });
  }

  async function saveSemester(input: SemesterInput): Promise<Result<SemesterDto>> {
    const editing = editedSemester(dialog);
    let result: Result<SemesterDto>;

    try {
      if (editing) {
        const changes: SemesterChanges = {
          startYear: input.startYear,
          endYear: input.endYear,
          term: input.term,
        };

        result = await actions.update(editing.id, changes);
      } else {
        result = await actions.create(input);
      }
    } catch {
      result = unavailable<SemesterDto>();
    }

    if (!result.ok) return result;

    setDialog(null);
    setActionError(undefined);
    setAnnouncement(`${semesterLabel(result.data)} berhasil disimpan.`);

    return result;
  }

  async function activateSemester(semester: SemesterDto): Promise<void> {
    if (pendingSemesterId) return;

    setPendingSemesterId(semester.id);
    setActionError(undefined);

    try {
      const result = await actions.setActive(semester.id, !semester.active);

      if (!result.ok) {
        setActionError(result.error.message);

        return;
      }

      setAnnouncement(
        `${semesterLabel(result.data)} berhasil ${result.data.active ? "diaktifkan" : "dinonaktifkan"}.`,
      );
    } catch {
      setActionError(unavailableMessage);
    } finally {
      setPendingSemesterId(null);
    }
  }

  async function confirmDelete(): Promise<void> {
    if (dialog?.kind !== "delete" || pendingSemesterId) return;

    const deletingDialog = dialog;
    setPendingSemesterId(deletingDialog.semester.id);

    try {
      const result = await actions.remove(deletingDialog.semester.id);

      if (!result.ok) {
        setDialog((current) =>
          current === deletingDialog ? { ...deletingDialog, error: result.error.message } : current,
        );

        return;
      }

      setDialog((current) => (current === deletingDialog ? null : current));
      setActionError(undefined);
      setAnnouncement(`${semesterLabel(deletingDialog.semester)} berhasil dihapus.`);
    } catch {
      setDialog((current) =>
        current === deletingDialog ? { ...deletingDialog, error: unavailableMessage } : current,
      );
    } finally {
      setPendingSemesterId(null);
    }
  }

  return (
    <main className="space-y-[13px]">
      <MasterDataHeader
        action={
          <button
            className={masterDataPrimaryButton}
            onClick={openCreate}
            ref={addSemesterRef}
            type="button"
          >
            <Plus aria-hidden="true" size={15} />
            Tambah semester
          </button>
        }
        description="Kelola periode akademik. Lebih dari satu semester dapat berstatus aktif secara bersamaan."
        title="Tahun Ajaran & Semester"
      />

      <MasterDataNotice>
        Sistem mendukung beberapa semester aktif beriringan untuk memfasilitasi semester reguler dan
        transisi.
      </MasterDataNotice>

      {actionError ? (
        <p
          className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium leading-[1.5] text-danger"
          role="alert"
        >
          {actionError}
        </p>
      ) : null}

      <section
        aria-busy={pendingSemesterId !== null}
        aria-label="Daftar semester"
        className={masterDataCard}
      >
        {initialError ? (
          <div className="p-3">
            <p
              className="rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium leading-[1.5] text-danger"
              role="alert"
            >
              {initialError}
            </p>
          </div>
        ) : semesters.length > 0 ? (
          <SemesterTable
            onActivate={activateSemester}
            onEdit={openEdit}
            onRemove={openDelete}
            pendingSemesterId={pendingSemesterId}
            semesters={semesters}
          />
        ) : (
          <MasterDataEmptyState
            description="Tambahkan tahun ajaran dan semester pertama."
            icon={<span aria-hidden="true">◷</span>}
            title="Belum ada semester."
          />
        )}

        {!initialError ? (
          <footer className={masterDataFooter}>
            <p>{initialPage.total} periode akademik</p>
            <div className="flex flex-wrap items-center gap-3">
              <span>{activeCount} semester aktif</span>
              {initialPage.total > initialPage.limit ? (
                <nav aria-label="Paginasi semester" className="flex flex-wrap items-center gap-2">
                  <span>
                    Halaman {initialPage.page} dari {pageCount}
                  </span>
                  {initialPage.page > 1 ? (
                    <Link
                      aria-label="Halaman sebelumnya"
                      className={masterDataPageButton}
                      href={`?page=${initialPage.page - 1}`}
                    >
                      <ChevronLeft aria-hidden="true" size={15} />
                    </Link>
                  ) : null}
                  {initialPage.page * initialPage.limit < initialPage.total ? (
                    <Link
                      aria-label="Halaman berikutnya"
                      className={masterDataPageButton}
                      href={`?page=${initialPage.page + 1}`}
                    >
                      <ChevronRight aria-hidden="true" size={15} />
                    </Link>
                  ) : null}
                </nav>
              ) : null}
            </div>
          </footer>
        ) : null}
      </section>

      <p aria-live="polite" className="sr-only" role="status">
        {announcement}
      </p>

      {dialog ? (
        <SemesterDialog
          dialog={dialog}
          fallbackFocusRef={addSemesterRef}
          isPending={pendingSemesterId !== null}
          key={dialog.kind === "form" ? `form-${dialog.mode}` : "delete"}
          onClose={() => setDialog(null)}
          onConfirmDelete={confirmDelete}
          onSave={saveSemester}
        />
      ) : null}
    </main>
  );
}
