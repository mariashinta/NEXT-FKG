"use client";

import type {
  ArchiveEntry,
  ArchiveMutation,
  DeleteArchiveInput,
  UUID,
} from "@/modules/archive/client";
import type { ClassContext } from "@/modules/classes";
import type { Result } from "@/modules/shared";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";
import { loadClassArchivePreview, uploadClassArchive } from "./class-archive-client";
import { ClassArchiveScreen } from "./class-archive-screen";
import type { ArchiveScreenError, ClassArchiveSnapshot } from "./class-archive-types";

type ClassArchiveWiredScreenProps = {
  classItem: ClassContext;
  edit?: ClassInfoEditConfig | null;
  initialEntries: ArchiveEntry[];
  initialError?: ArchiveScreenError | null;
  initialLastChangedAt?: string | null;
  checkOperationAction: (requestId: UUID) => Promise<Result<ArchiveMutation>>;
  refreshHistoryAction: () => Promise<Result<ClassArchiveSnapshot>>;
  removeArchiveAction: (input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>;
};

export function ClassArchiveWiredScreen({
  checkOperationAction,
  refreshHistoryAction,
  removeArchiveAction,
  ...props
}: ClassArchiveWiredScreenProps): React.JSX.Element {
  return (
    <ClassArchiveScreen
      {...props}
      onCheckOperation={checkOperationAction}
      onLoadPreview={loadClassArchivePreview}
      onRefreshHistory={refreshHistoryAction}
      onRemove={removeArchiveAction}
      onUpload={uploadClassArchive}
    />
  );
}
