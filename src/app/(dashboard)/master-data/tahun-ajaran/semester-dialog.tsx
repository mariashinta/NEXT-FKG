"use client";

import { useEffect, useRef } from "react";
import type { SemesterDto, SemesterInput } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import {
  MasterDataDialog,
  MasterDataNotice,
  masterDataDangerButton,
  masterDataFormActions,
  masterDataSecondaryButton,
} from "../master-data-patterns";
import { semesterLabel } from "./semester-list-utils";
import { SemesterForm } from "./semester-form";

export type SemesterDialogState =
  | { kind: "form"; mode: "create" }
  | { kind: "form"; mode: "edit"; semester: SemesterDto }
  | { kind: "delete"; semester: SemesterDto; error?: string };

type SemesterDialogProps = {
  dialog: SemesterDialogState;
  fallbackFocusRef: React.RefObject<HTMLButtonElement | null>;
  isPending: boolean;
  onClose: () => void;
  onSave: (input: SemesterInput) => Promise<Result<SemesterDto>>;
  onConfirmDelete: () => Promise<void>;
};

function dialogTitle(dialog: SemesterDialogState): string {
  if (dialog.kind === "delete") return "Konfirmasi penghapusan";

  return dialog.mode === "create" ? "Tambah semester" : "Ubah semester";
}

export function SemesterDialog({
  dialog,
  fallbackFocusRef,
  isPending,
  onClose,
  onSave,
  onConfirmDelete,
}: SemesterDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLElement>(null);
  const title = dialogTitle(dialog);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const fallbackFocusTarget = fallbackFocusRef.current;

    const initialFocusTarget =
      dialogRef.current?.querySelector<HTMLElement>("input:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>("select:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>("button:not([disabled])");

    initialFocusTarget?.focus();

    return () => {
      const target =
        previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected
          ? previouslyFocused
          : fallbackFocusTarget;

      target?.focus();
    };
  }, [fallbackFocusRef]);

  return (
    <MasterDataDialog
      onClose={onClose}
      ref={dialogRef}
      subtitle={dialog.kind === "delete" ? semesterLabel(dialog.semester) : undefined}
      title={title}
      titleId="semester-dialog-title"
    >
      {dialog.kind === "form" ? (
        <SemesterForm
          key={dialog.mode === "edit" ? dialog.semester.id : "new-semester"}
          onCancel={onClose}
          onSave={onSave}
          semester={dialog.mode === "edit" ? dialog.semester : undefined}
        />
      ) : (
        <div className="space-y-4">
          {dialog.error ? (
            <MasterDataNotice role="alert" tone="danger">
              {dialog.error}
            </MasterDataNotice>
          ) : null}
          <p className="text-[11px] leading-5 text-[#506174]">
            Yakin ingin menghapus semester ini? Data yang sudah memiliki kelas tidak dapat dihapus.
          </p>
          <div className={masterDataFormActions}>
            <button className={masterDataSecondaryButton} onClick={onClose} type="button">
              Batal
            </button>
            <button
              className={masterDataDangerButton}
              disabled={isPending}
              onClick={onConfirmDelete}
              type="button"
            >
              {isPending ? "Menghapus..." : "Konfirmasi hapus"}
            </button>
          </div>
        </div>
      )}
    </MasterDataDialog>
  );
}
