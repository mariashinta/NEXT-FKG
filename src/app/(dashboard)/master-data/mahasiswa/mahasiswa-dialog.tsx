"use client";

import { useEffect, useRef, useState } from "react";
import type { ProgramDto, StudentDto, StudentInput, UUID } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import {
  MasterDataDialog,
  MasterDataNotice,
  masterDataDangerButton,
  masterDataFormActions,
  masterDataSecondaryButton,
} from "../master-data-patterns";
import { MahasiswaForm } from "./mahasiswa-form";

export type MahasiswaDialogState =
  | { kind: "form"; mode: "create" }
  | { kind: "form"; mode: "edit"; student: StudentDto }
  | { kind: "delete"; student: StudentDto };

type MahasiswaDialogProps = {
  dialog: MahasiswaDialogState;
  onClose: () => void;
  onSave: (input: StudentInput) => Promise<Result<StudentDto>>;
  onConfirmDelete: (id: UUID) => Promise<Result<{ id: UUID }>>;
  programs: ProgramDto[];
};

function dialogTitle(dialog: MahasiswaDialogState): string {
  if (dialog.kind === "delete") return "Konfirmasi penghapusan";

  return dialog.mode === "create" ? "Tambah mahasiswa" : "Ubah mahasiswa";
}

function DeleteStudent({
  student,
  onCancel,
  onConfirm,
}: {
  student: StudentDto;
  onCancel: () => void;
  onConfirm: (id: UUID) => Promise<Result<{ id: UUID }>>;
}): React.JSX.Element {
  const [error, setError] = useState<string | null>(null);
  const [relationBlocked, setRelationBlocked] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (relationBlocked) cancelRef.current?.focus();
  }, [relationBlocked]);

  async function confirmDelete(): Promise<void> {
    if (isDeleting) return;

    setError(null);
    setRelationBlocked(false);
    setIsDeleting(true);

    try {
      const result = await onConfirm(student.id);

      if (result.ok) {
        onCancel();

        return;
      }

      setRelationBlocked(result.error.code === "MASTER_IN_USE");
      setError(result.error.message);
    } catch {
      setError("Data mahasiswa belum dapat diproses. Coba lagi.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <MasterDataNotice tone="warning">
        Hapus mahasiswa <strong>{student.name}</strong>? Mahasiswa yang tercatat pada kelas tidak
        dapat dihapus dan riwayat kelasnya tetap tersimpan.
      </MasterDataNotice>
      {error ? (
        <MasterDataNotice role="alert" tone="danger">
          <p className="font-bold">{error}</p>
          {relationBlocked ? (
            <p>Riwayat kelas tetap utuh. Hapus keikutsertaan kelas terlebih dahulu.</p>
          ) : null}
        </MasterDataNotice>
      ) : null}
      <footer className={masterDataFormActions}>
        <button
          className={masterDataSecondaryButton}
          onClick={onCancel}
          ref={cancelRef}
          type="button"
        >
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

export function MahasiswaDialog({
  dialog,
  onClose,
  onSave,
  onConfirmDelete,
  programs,
}: MahasiswaDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLElement>(null);
  const title = dialogTitle(dialog);
  const student = "student" in dialog ? dialog.student : undefined;

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const dialog = dialogRef.current;

    const initialFocusTarget =
      dialog?.querySelector<HTMLElement>("input:not([disabled])") ??
      dialog?.querySelector<HTMLElement>("select:not([disabled])") ??
      dialog?.querySelector<HTMLElement>("button:not([disabled])");

    initialFocusTarget?.focus();

    return () => {
      if (
        previouslyFocused instanceof HTMLElement &&
        previouslyFocused.isConnected &&
        (!dialog || !document.body.contains(dialog))
      ) {
        previouslyFocused.focus();
      }
    };
  }, []);

  return (
    <MasterDataDialog
      onClose={onClose}
      ref={dialogRef}
      subtitle={student?.nim}
      title={title}
      titleId="student-dialog-title"
    >
      {dialog.kind === "form" ? (
        <MahasiswaForm
          key={student?.id ?? "new-student"}
          onCancel={onClose}
          onSave={onSave}
          programs={programs}
          student={student}
        />
      ) : (
        <DeleteStudent student={dialog.student} onCancel={onClose} onConfirm={onConfirmDelete} />
      )}
    </MasterDataDialog>
  );
}
