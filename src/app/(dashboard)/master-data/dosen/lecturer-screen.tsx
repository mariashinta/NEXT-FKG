"use client";

import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";
import type { LecturerChanges, LecturerDto, LecturerInput, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import {
  MasterDataHeader,
  MasterDataNotice,
  masterDataControl,
  masterDataPrimaryButton,
  masterDataSearchField,
  masterDataSearchInput,
  masterDataSecondaryButton,
  masterDataToolbar,
} from "../master-data-patterns";
import { LecturerDialog } from "./lecturer-dialog";
import type { LecturerDialogState } from "./lecturer-dialog";
import { LecturerList } from "./lecturer-list";

const unavailableMessage = "Data dosen belum dapat diproses. Coba lagi.";

export type LecturerScreenActions = {
  create: (input: LecturerInput) => Promise<Result<LecturerDto>>;
  update: (id: UUID, changes: LecturerChanges) => Promise<Result<LecturerDto>>;
  remove: (id: UUID) => Promise<Result<{ id: UUID }>>;
};

type LecturerScreenProps = {
  actions: LecturerScreenActions;
  departments: string[];
  initialError?: string;
  initialLecturers: LecturerDto[];
  initialPage: { page: number; limit: number; total: number };
};

function getDialogKey(dialog: LecturerDialogState): string {
  if (dialog.kind === "delete") return "delete";

  return dialog.kind + "-" + dialog.mode;
}

function findEditingLecturer(dialog: LecturerDialogState | null): LecturerDto | undefined {
  if (dialog?.kind === "form" && dialog.mode === "edit") return dialog.lecturer;

  return undefined;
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

function sortLecturers(lecturers: LecturerDto[]): LecturerDto[] {
  return [...lecturers].sort((left, right) => left.nip.localeCompare(right.nip));
}

export function LecturerScreen({
  actions,
  departments,
  initialError,
  initialLecturers,
  initialPage,
}: LecturerScreenProps): React.JSX.Element {
  const [optimisticLecturers, setOptimisticLecturers] = useState<{
    items: LecturerDto[];
    source: LecturerDto[];
  } | null>(null);

  const [dialog, setDialog] = useState<LecturerDialogState | null>(null);

  const [announcement, setAnnouncement] = useState("");
  const [pendingLecturerId, setPendingLecturerId] = useState<UUID | null>(null);

  const [{ search, department, page }, setListQuery] = useQueryStates(
    {
      search: parseAsString.withDefault(""),
      department: parseAsString.withDefault(""),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false, history: "replace" },
  );

  const availableDepartment = departments.includes(department) ? department : "";

  const lecturers =
    optimisticLecturers?.source === initialLecturers ? optimisticLecturers.items : initialLecturers;

  const pageCount = Math.max(1, Math.ceil(initialPage.total / initialPage.limit));
  const currentPage = Math.min(Math.max(page, 1), pageCount);
  const filtered = search !== "" || availableDepartment !== "";

  useEffect(() => {
    if (department !== availableDepartment || page !== currentPage) {
      void setListQuery({ department: availableDepartment, page: currentPage });
    }
  }, [availableDepartment, currentPage, department, page, setListQuery]);

  async function saveLecturer(input: LecturerInput): Promise<void> {
    if (dialog?.kind !== "form") return;

    const savingDialog = dialog;
    const editingLecturer = findEditingLecturer(dialog);
    let result: Result<LecturerDto>;

    try {
      if (editingLecturer) {
        const changes: LecturerChanges = {
          nip: input.nip,
          name: input.name,
          department: input.department,
          active: input.active,
        };

        result = await actions.update(editingLecturer.id, changes);
      } else {
        result = await actions.create(input);
      }
    } catch {
      result = unavailable<LecturerDto>();
    }

    if (!result.ok) {
      setDialog((current) =>
        current === savingDialog ? { ...savingDialog, error: result.error.message } : current,
      );

      return;
    }

    setOptimisticLecturers((current) => {
      const currentItems = current?.source === initialLecturers ? current.items : initialLecturers;
      const otherLecturers = currentItems.filter((lecturer) => lecturer.id !== result.data.id);

      return {
        items: sortLecturers([...otherLecturers, result.data]),
        source: initialLecturers,
      };
    });
    setDialog(null);
    setAnnouncement(result.data.name + " berhasil disimpan.");
    void setListQuery({ search: result.data.nip, department: "", page: 1 });
  }

  async function confirmDelete(): Promise<void> {
    if (dialog?.kind !== "delete" || pendingLecturerId) return;

    const deletingDialog = dialog;
    setPendingLecturerId(deletingDialog.lecturer.id);

    try {
      const result = await actions.remove(deletingDialog.lecturer.id);

      if (!result.ok) {
        setDialog((current) =>
          current === deletingDialog ? { ...deletingDialog, error: result.error.message } : current,
        );

        return;
      }

      setOptimisticLecturers((current) => {
        const currentItems =
          current?.source === initialLecturers ? current.items : initialLecturers;

        return {
          items: currentItems.filter((lecturer) => lecturer.id !== deletingDialog.lecturer.id),
          source: initialLecturers,
        };
      });
      setDialog(null);
      setAnnouncement(deletingDialog.lecturer.name + " berhasil dihapus.");
    } catch {
      setDialog((current) =>
        current === deletingDialog ? { ...deletingDialog, error: unavailableMessage } : current,
      );
    } finally {
      setPendingLecturerId(null);
    }
  }

  return (
    <main className="space-y-[13px]">
      <MasterDataHeader
        action={
          <>
            <Link className={masterDataSecondaryButton} href="/master-data/dosen/impor">
              Impor dosen
            </Link>
            <button
              className={masterDataPrimaryButton}
              onClick={() => setDialog({ kind: "form", mode: "create" })}
              type="button"
            >
              <Plus aria-hidden="true" size={15} />
              Tambah dosen
            </button>
          </>
        }
        description="Kelola data dosen FKG: NIP, Nama, dan Departemen."
        title="Dosen"
      />

      <div className={masterDataToolbar}>
        <label className={masterDataSearchField}>
          <span className="sr-only">Cari NIP atau nama</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-[#9aa7b4]"
            size={15}
          />
          <input
            aria-label="Cari NIP atau nama"
            className={masterDataSearchInput}
            onChange={(event) => void setListQuery({ search: event.currentTarget.value, page: 1 })}
            placeholder="Cari NIP atau nama"
            type="search"
            value={search}
          />
        </label>
        <select
          aria-label="Filter departemen"
          className={`${masterDataControl} min-w-[12rem]`}
          onChange={(event) =>
            void setListQuery({ department: event.currentTarget.value, page: 1 })
          }
          value={availableDepartment}
        >
          <option value="">Semua departemen</option>
          {departments.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      {initialError ? (
        <MasterDataNotice role="alert" tone="danger">
          <p>{initialError}</p>
          <button
            className={`${masterDataSecondaryButton} mt-2 min-h-9 px-3 text-[10px]`}
            onClick={() => window.location.reload()}
            type="button"
          >
            Coba lagi
          </button>
        </MasterDataNotice>
      ) : (
        <LecturerList
          currentPage={currentPage}
          filtered={filtered}
          onDelete={(lecturer) => setDialog({ kind: "delete", lecturer })}
          onEdit={(lecturer) => setDialog({ kind: "form", mode: "edit", lecturer })}
          onNextPage={() => void setListQuery({ page: Math.min(currentPage + 1, pageCount) })}
          onPreviousPage={() => void setListQuery({ page: Math.max(1, currentPage - 1) })}
          pageCount={pageCount}
          totalCount={initialPage.total}
          visibleLecturers={lecturers}
        />
      )}

      <p aria-live="polite" className="sr-only" role="status">
        {announcement}
      </p>

      {dialog ? (
        <LecturerDialog
          departments={departments}
          dialog={dialog}
          isPending={dialog.kind === "delete" && pendingLecturerId === dialog.lecturer.id}
          key={getDialogKey(dialog)}
          onClose={() => setDialog(null)}
          onConfirmDelete={confirmDelete}
          onSave={saveLecturer}
        />
      ) : null}
    </main>
  );
}
