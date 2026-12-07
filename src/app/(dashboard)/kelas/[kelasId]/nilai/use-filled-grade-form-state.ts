"use client";

import type {
  FilledGradeFormDocumentModel,
  OperationalDocumentModel,
} from "@/modules/operational-documents";
import type { Result } from "@/modules/shared";
import type { DocumentScreenError } from "../documents/document-screen-parts";
import { useDocumentScreenState } from "../documents/use-document-screen-state";

const DEFAULT_NO_SAVED_GRADES_ERROR: DocumentScreenError = {
  code: "NO_SAVED_GRADES",
  message: "Belum ada nilai tersimpan untuk peserta aktif.",
};

export function useFilledGradeFormState({
  initialError,
  initialModel,
  onRefresh,
}: {
  initialError?: DocumentScreenError | null;
  initialModel?: FilledGradeFormDocumentModel | null;
  onRefresh?: () => Promise<Result<OperationalDocumentModel>>;
}) {
  const hasExplicitDocumentState = initialModel !== undefined || initialError !== undefined;
  const resolvedModel = initialModel ?? null;

  const resolvedError = hasExplicitDocumentState
    ? (initialError ?? null)
    : DEFAULT_NO_SAVED_GRADES_ERROR;

  const state = useDocumentScreenState<FilledGradeFormDocumentModel>({
    kind: "filled-grade-form",
    initialError: resolvedError,
    initialModel: resolvedModel,
    refreshUnavailableMessage: "Pratinjau Formulir Nilai Terisi belum dapat disegarkan. Coba lagi.",
  });

  return {
    model: state.model,
    previewError: state.previewError,
    actionError: state.actionError,
    hasDownloadRetry: state.hasDownloadRetry,
    isRetrying: state.isRetrying,
    canRetryPreview: Boolean(onRefresh),
    clearErrors: state.clearErrors,
    refreshAfterSave: () =>
      state.refreshModel("preview", onRefresh, { showErrorInBannerWhenModelPresent: true }),
    refreshBeforePrint: () => state.refreshModel("print", onRefresh),
    handleDownloadError: state.handleDownloadError,
    handleRetry: () => state.handleRetry(onRefresh),
  };
}
