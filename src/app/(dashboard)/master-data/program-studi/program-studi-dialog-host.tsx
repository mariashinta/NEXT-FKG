import type { ProgramDto, ProgramInput } from "@/modules/master-data";
import { ProgramStudiDialog } from "./program-studi-dialog";
import type { ProgramStudiDialogState } from "./program-studi-dialog";

type ProgramStudiDialogHostProps = {
  dialog: ProgramStudiDialogState | null;
  isPending: boolean;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
  onEdit: (program: ProgramDto) => void;
  onSave: (input: ProgramInput) => Promise<void>;
};

function getDialogKey(dialog: ProgramStudiDialogState): string {
  return dialog.kind === "form" ? `${dialog.kind}-${dialog.mode}` : dialog.kind;
}

export function ProgramStudiDialogHost({
  dialog,
  isPending,
  onClose,
  onConfirmDelete,
  onEdit,
  onSave,
}: ProgramStudiDialogHostProps): React.JSX.Element | null {
  if (!dialog) return null;

  return (
    <ProgramStudiDialog
      dialog={dialog}
      isPending={isPending}
      key={getDialogKey(dialog)}
      onClose={onClose}
      onConfirmDelete={onConfirmDelete}
      onEdit={onEdit}
      onSave={onSave}
    />
  );
}
