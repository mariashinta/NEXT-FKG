"use client";

import { useEffect, useRef, useState } from "react";
import type { Result } from "@/modules/shared";
import type { CourseDto, CourseInput, ProgramDto, UUID } from "@/modules/master-data";
import {
  MasterDataDialog,
  MasterDataNotice,
  masterDataDangerButton,
  masterDataFormActions,
  masterDataSecondaryButton,
} from "../master-data-patterns";
import { MataKuliahDetails } from "./mata-kuliah-details";
import { MataKuliahForm } from "./mata-kuliah-form";

export type MataKuliahDialogState =
  | { kind: "form"; mode: "create" }
  | { kind: "form"; mode: "edit"; course: CourseDto }
  | { kind: "details"; course: CourseDto }
  | { kind: "delete"; course: CourseDto };

type MataKuliahDialogProps = {
  dialog: MataKuliahDialogState;
  programs: ProgramDto[];
  onClose: () => void;
  onEdit: (course: CourseDto) => void;
  onSave: (input: CourseInput) => Promise<Result<CourseDto>>;
  onConfirmDelete: (id: UUID) => Promise<Result<{ id: UUID }>>;
};

function dialogTitle(dialog: MataKuliahDialogState): string {
  if (dialog.kind === "form") {
    return dialog.mode === "create" ? "Tambah mata kuliah" : "Ubah mata kuliah";
  }

  if (dialog.kind === "details") return "Rincian mata kuliah";

  return "Konfirmasi penghapusan";
}

function CourseDetailsDialog({
  course,
  programs,
  onClose,
  onEdit,
}: {
  course: CourseDto;
  programs: ProgramDto[];
  onClose: () => void;
  onEdit: (course: CourseDto) => void;
}): React.JSX.Element {
  return (
    <div className="space-y-4">
      <MataKuliahDetails course={course} programs={programs} />
      <footer className={masterDataFormActions}>
        <button className={masterDataSecondaryButton} onClick={onClose} type="button">
          Tutup
        </button>
        <button className={masterDataSecondaryButton} onClick={() => onEdit(course)} type="button">
          Ubah mata kuliah
        </button>
      </footer>
    </div>
  );
}

function CourseDeleteDialog({
  course,
  onCancel,
  onConfirm,
}: {
  course: CourseDto;
  onCancel: () => void;
  onConfirm: (id: UUID) => Promise<Result<{ id: UUID }>>;
}): React.JSX.Element {
  const [error, setError] = useState<string | null>(null);
  const [relationBlocked, setRelationBlocked] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function confirmDelete(): Promise<void> {
    if (isDeleting) return;

    setError(null);
    setRelationBlocked(false);
    setIsDeleting(true);

    try {
      const result = await onConfirm(course.id);

      if (result.ok) {
        onCancel();

        return;
      }

      setRelationBlocked(result.error.code === "MASTER_IN_USE");
      setError(result.error.message);
    } catch {
      setRelationBlocked(false);
      setError("Data mata kuliah belum dapat diproses. Coba lagi.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <MasterDataNotice tone="warning">
        Hapus mata kuliah <strong>{course.name}</strong>? Jika masih dipakai kelas, penghapusan akan
        ditolak dan data tetap tersimpan.
      </MasterDataNotice>
      {error ? (
        <MasterDataNotice role="alert" tone="danger">
          <p className="font-bold">{error}</p>
          {relationBlocked ? (
            <p className="mt-1">
              Perbaiki kelas terkait terlebih dahulu sebelum menghapus mata kuliah.
            </p>
          ) : null}
        </MasterDataNotice>
      ) : null}
      <footer className={masterDataFormActions}>
        <button className={masterDataSecondaryButton} onClick={onCancel} type="button">
          Batal
        </button>
        {!relationBlocked ? (
          <button
            className={masterDataDangerButton}
            disabled={isDeleting}
            onClick={() => void confirmDelete()}
            type="button"
          >
            {isDeleting ? "Menghapus..." : "Konfirmasi hapus"}
          </button>
        ) : null}
      </footer>
    </div>
  );
}

function MataKuliahDialogBody({
  dialog,
  programs,
  onClose,
  onEdit,
  onSave,
  onConfirmDelete,
}: MataKuliahDialogProps): React.JSX.Element {
  if (dialog.kind === "form") {
    return (
      <MataKuliahForm
        key={dialog.mode === "edit" ? dialog.course.id : "new-course"}
        course={dialog.mode === "edit" ? dialog.course : undefined}
        onCancel={onClose}
        onSave={onSave}
        programs={programs}
      />
    );
  }

  if (dialog.kind === "details") {
    return (
      <CourseDetailsDialog
        course={dialog.course}
        onClose={onClose}
        onEdit={onEdit}
        programs={programs}
      />
    );
  }

  return (
    <CourseDeleteDialog course={dialog.course} onCancel={onClose} onConfirm={onConfirmDelete} />
  );
}

export function MataKuliahDialog({
  dialog,
  programs,
  onClose,
  onEdit,
  onSave,
  onConfirmDelete,
}: MataKuliahDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLElement>(null);
  const title = dialogTitle(dialog);

  useEffect(() => {
    const previouslyFocused = document.activeElement;

    const initialFocusTarget =
      dialogRef.current?.querySelector<HTMLElement>("input:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>("select:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>("button:not([disabled])");

    initialFocusTarget?.focus();

    return () => {
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, []);

  const courseCode = "course" in dialog ? dialog.course.code : null;

  return (
    <MasterDataDialog
      onClose={onClose}
      ref={dialogRef}
      subtitle={courseCode ?? undefined}
      title={title}
      titleId="course-dialog-title"
    >
      <MataKuliahDialogBody
        dialog={dialog}
        onClose={onClose}
        onEdit={onEdit}
        onSave={onSave}
        onConfirmDelete={onConfirmDelete}
        programs={programs}
      />
    </MasterDataDialog>
  );
}
