"use client";

import { useEffect, useRef } from "react";
import type { LecturerDto, LecturerInput } from "@/modules/master-data";
import {
  MasterDataDialog,
  MasterDataNotice,
  masterDataDangerButton,
  masterDataFormActions,
  masterDataSecondaryButton,
} from "../master-data-patterns";
import { LecturerForm } from "./lecturer-form";

export type LecturerDialogState =
  | { kind: "form"; mode: "create"; error?: string }
  | { kind: "form"; mode: "edit"; lecturer: LecturerDto; error?: string }
  | { kind: "delete"; lecturer: LecturerDto; error?: string };

type LecturerDialogProps = {
  departments: string[];
  dialog: LecturerDialogState;
  isPending: boolean;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
  onSave: (input: LecturerInput) => Promise<void>;
};

function dialogTitle(dialog: LecturerDialogState): string {
  if (dialog.kind === "delete") return "Konfirmasi penghapusan";

  return dialog.mode === "create" ? "Tambah dosen" : "Ubah data dosen";
}

export function LecturerDialog({
  departments,
  dialog,
  isPending,
  onClose,
  onConfirmDelete,
  onSave,
}: LecturerDialogProps): React.JSX.Element {
  const title = dialogTitle(dialog);
  const dialogRef = useRef<HTMLElement>(null);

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
      title={title}
      titleId="lecturer-dialog-title"
    >
      {dialog.kind === "form" ? (
        <div className="space-y-4">
          {dialog.error ? (
            <MasterDataNotice role="alert" tone="danger">
              {dialog.error}
            </MasterDataNotice>
          ) : null}
          <LecturerForm
            departments={departments}
            key={dialog.mode === "edit" ? dialog.lecturer.id : "create"}
            lecturer={dialog.mode === "edit" ? dialog.lecturer : undefined}
            onCancel={onClose}
            onSave={onSave}
            submitLabel={dialog.mode === "create" ? "Simpan dosen" : "Simpan perubahan"}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <MasterDataNotice tone="warning">
            Hapus data dosen <strong>{dialog.lecturer.name}</strong>? Jika masih ditugaskan pada
            kelas, penghapusan akan ditolak.
          </MasterDataNotice>
          {dialog.error ? (
            <MasterDataNotice role="alert" tone="danger">
              {dialog.error}
            </MasterDataNotice>
          ) : null}
          <footer className={masterDataFormActions}>
            <button className={masterDataSecondaryButton} onClick={onClose} type="button">
              Batal
            </button>
            {!dialog.error ? (
              <button
                className={masterDataDangerButton}
                disabled={isPending}
                onClick={() => void onConfirmDelete()}
                type="button"
              >
                Konfirmasi hapus
              </button>
            ) : null}
          </footer>
        </div>
      )}
    </MasterDataDialog>
  );
}
