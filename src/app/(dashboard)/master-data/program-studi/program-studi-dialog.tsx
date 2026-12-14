"use client";

import { useEffect, useRef } from "react";
import type { ProgramDto, ProgramInput } from "@/modules/master-data";
import {
  MasterDataDialog,
  MasterDataNotice,
  masterDataDangerButton,
  masterDataFieldLabel,
  masterDataFormActions,
  masterDataSecondaryButton,
} from "../master-data-patterns";
import { ProgramStudiForm } from "./program-studi-form";

export type ProgramStudiDialogState =
  | { kind: "form"; mode: "create"; error?: string }
  | { kind: "form"; mode: "edit"; program: ProgramDto; error?: string }
  | { kind: "details"; program: ProgramDto }
  | { kind: "delete"; program: ProgramDto; error?: string };

type ProgramStudiDialogProps = {
  dialog: ProgramStudiDialogState;
  isPending: boolean;
  onClose: () => void;
  onEdit: (program: ProgramDto) => void;
  onSave: (input: ProgramInput) => Promise<void>;
  onConfirmDelete: () => Promise<void>;
};

function dialogTitle(dialog: ProgramStudiDialogState): string {
  if (dialog.kind === "form") {
    return dialog.mode === "create" ? "Tambah program studi" : "Ubah program studi";
  }

  if (dialog.kind === "details") return "Rincian program studi";

  return "Konfirmasi penghapusan";
}

function dialogSubtitle(dialog: ProgramStudiDialogState): string | undefined {
  if (dialog.kind === "delete") return dialog.program.code;

  return undefined;
}

function ProgramDetails({ program }: { program: ProgramDto }): React.JSX.Element {
  const details = [
    { label: "Kode", value: program.code },
    { label: "Nama program studi", value: program.name },
    { label: "Jenjang", value: program.level },
    { label: "Kapasitas", value: String(program.defaultCapacity) },
  ];

  return (
    <dl className="grid gap-[13px] sm:grid-cols-2">
      {details.map((detail) => (
        <div
          className="min-w-0 rounded-lg border border-line bg-[#f8fafb] px-[13px] py-[11px]"
          key={detail.label}
        >
          <dt className={masterDataFieldLabel}>{detail.label}</dt>
          <dd className="mt-1 break-words text-[11px] font-bold text-ink">{detail.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProgramStudiDialog({
  dialog,
  isPending,
  onClose,
  onEdit,
  onSave,
  onConfirmDelete,
}: ProgramStudiDialogProps): React.JSX.Element {
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;

    const initialFocusTarget =
      dialogRef.current?.querySelector<HTMLElement>("input:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>("select:not([disabled])") ??
      dialogRef.current?.querySelector<HTMLElement>("button:not([disabled])");

    initialFocusTarget?.focus();

    return () => {
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, []);

  return (
    <MasterDataDialog
      onClose={onClose}
      ref={dialogRef}
      subtitle={dialogSubtitle(dialog)}
      title={dialogTitle(dialog)}
      titleId="program-dialog-title"
    >
      {dialog.kind === "form" ? (
        <div className="space-y-4">
          {dialog.error ? (
            <MasterDataNotice role="alert" tone="danger">
              {dialog.error}
            </MasterDataNotice>
          ) : null}
          <ProgramStudiForm
            key={dialog.mode === "edit" ? dialog.program.id : "new-program"}
            onCancel={onClose}
            onSave={onSave}
            program={dialog.mode === "edit" ? dialog.program : undefined}
          />
        </div>
      ) : null}

      {dialog.kind === "details" ? (
        <div className="space-y-4">
          <ProgramDetails program={dialog.program} />
          <footer className={masterDataFormActions}>
            <button className={masterDataSecondaryButton} onClick={onClose} type="button">
              Tutup
            </button>
            <button
              className={masterDataSecondaryButton}
              onClick={() => onEdit(dialog.program)}
              type="button"
            >
              Ubah program studi
            </button>
          </footer>
        </div>
      ) : null}

      {dialog.kind === "delete" ? (
        <div className="space-y-4">
          <MasterDataNotice tone="warning">
            Hapus program studi <strong>{dialog.program.name}</strong>? Jika masih dipakai data
            akademik, penghapusan akan ditolak dan data tetap tersimpan.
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
      ) : null}
    </MasterDataDialog>
  );
}
