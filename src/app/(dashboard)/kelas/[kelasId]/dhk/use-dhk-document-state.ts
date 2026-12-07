"use client";

import type { OperationalDocumentModel } from "@/modules/operational-documents";
import type { Result } from "@/modules/shared";
import type { DocumentScreenError } from "../documents/document-screen-parts";
import { useDocumentScreenState } from "../documents/use-document-screen-state";

export type DhkDocumentModel = Extract<OperationalDocumentModel, { kind: "dhk" }>;

export function useDhkDocumentState({
  initialError,
  initialModel,
  onRefresh,
}: {
  initialError: DocumentScreenError | null;
  initialModel: DhkDocumentModel | null;
  onRefresh?: () => Promise<Result<OperationalDocumentModel>>;
}) {
  const state = useDocumentScreenState<DhkDocumentModel>({
    kind: "dhk",
    initialError,
    initialModel,
    refreshUnavailableMessage: "Pratinjau Daftar Hadir Kuliah belum dapat disegarkan. Coba lagi.",
    onRefresh: onRefresh ? () => onRefresh() : undefined,
  });

  function refreshModel(source: "preview" | "print"): Promise<boolean> {
    const classId = state.model?.context.id ?? "00000000-0000-4000-8000-000000000000";

    return state.refreshModel(source, { classId, kind: "dhk" });
  }

  function handleRetry(): Promise<void> {
    const classId = state.model?.context.id ?? "00000000-0000-4000-8000-000000000000";

    return state.handleRetry(() => ({ classId, kind: "dhk" }));
  }

  return {
    model: state.model,
    previewError: state.previewError,
    actionError: state.actionError,
    hasDownloadRetry: state.hasDownloadRetry,
    isRetrying: state.isRetrying,
    clearErrors: state.clearErrors,
    refreshModel,
    handleDownloadError: state.handleDownloadError,
    handleRetry,
  };
}
