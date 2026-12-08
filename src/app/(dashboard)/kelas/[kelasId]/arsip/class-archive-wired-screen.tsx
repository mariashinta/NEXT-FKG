"use client";

import type { ArchiveEntry, ArchiveMutation, UUID } from "@/modules/archive/client";
import type { ClassContext } from "@/modules/classes";
import type { Result } from "@/modules/shared";
import { uploadClassArchive } from "./class-archive-client";
import { ClassArchiveScreen } from "./class-archive-screen";
import type { ArchiveScreenError, ClassArchiveSnapshot } from "./class-archive-types";

type ClassArchiveWiredScreenProps = {
  classItem: ClassContext;
  initialEntries: ArchiveEntry[];
  initialError?: ArchiveScreenError | null;
  initialLastChangedAt?: string | null;
  checkOperationAction: (requestId: UUID) => Promise<Result<ArchiveMutation>>;
  refreshHistoryAction: () => Promise<Result<ClassArchiveSnapshot>>;
};

export function ClassArchiveWiredScreen({
  checkOperationAction,
  refreshHistoryAction,
  ...props
}: ClassArchiveWiredScreenProps): React.JSX.Element {
  return (
    <ClassArchiveScreen
      {...props}
      onCheckOperation={checkOperationAction}
      onRefreshHistory={refreshHistoryAction}
      onUpload={uploadClassArchive}
    />
  );
}
