"use client";

import type { ClassContext, UUID } from "@/modules/classes";
import type { DocumentRequest, OperationalDocumentModel } from "@/modules/operational-documents";
import type { ApiError, Result } from "@/modules/shared";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";
import { DocumentExportControls } from "../documents/document-export-controls";
import {
  DocumentAlert,
  DocumentPageChrome,
  DocumentPreviewPanel,
  type DocumentScreenError,
} from "../documents/document-screen-parts";
import { DhkPreview } from "./dhk-preview";
import { type DhkDocumentModel, useDhkDocumentState } from "./use-dhk-document-state";

export type DhkDocumentScreenProps = {
  classId: UUID;
  classItem?: ClassContext | null;
  edit?: ClassInfoEditConfig | null;
  editOptionsError?: string | null;
  initialError?: DocumentScreenError | null;
  initialModel: DhkDocumentModel | null;
  onRefresh?: () => Promise<Result<OperationalDocumentModel>>;
};

const FALLBACK_ERROR: DocumentScreenError = {
  code: "INTERNAL_ERROR",
  message: "Pratinjau Daftar Hadir Kuliah belum dapat dimuat. Coba lagi.",
};

function DhkExportControls({
  clearErrors,
  handleDownloadError,
  isRetrying,
  model,
  refreshModel,
  request,
}: {
  clearErrors: () => void;
  handleDownloadError: (error: ApiError, retry: () => void) => void;
  isRetrying: boolean;
  model: DhkDocumentModel | null;
  refreshModel: (source: "preview" | "print") => Promise<boolean>;
  request: DocumentRequest;
}): React.JSX.Element {
  return (
    <DocumentExportControls
      disabled={!model || isRetrying}
      onBeforePrint={() => refreshModel(model ? "print" : "preview")}
      onClearError={clearErrors}
      onDownloadError={handleDownloadError}
      onDownloadSuccess={clearErrors}
      request={request}
    />
  );
}

function DhkPreviewContent({
  actionError,
  handleRetry,
  isRetrying,
  model,
  onRefresh,
  previewError,
}: {
  actionError: DocumentScreenError | null;
  handleRetry: () => void;
  isRetrying: boolean;
  model: DhkDocumentModel | null;
  onRefresh?: () => Promise<Result<OperationalDocumentModel>>;
  previewError: DocumentScreenError | null;
}): React.JSX.Element {
  const fallbackError = previewError ?? FALLBACK_ERROR;

  if (!model) {
    return (
      <DocumentAlert
        error={fallbackError}
        isRetrying={isRetrying}
        onRetry={onRefresh ? () => void handleRetry() : undefined}
      />
    );
  }

  return (
    <>
      {actionError ? (
        <DocumentAlert
          error={actionError}
          isRetrying={isRetrying}
          onRetry={() => void handleRetry()}
        />
      ) : null}
      <DhkPreview model={model} />
    </>
  );
}

export function DhkDocumentScreen({
  classItem = null,
  classId,
  edit = null,
  editOptionsError = null,
  initialError = null,
  initialModel,
  onRefresh,
}: DhkDocumentScreenProps): React.JSX.Element {
  const {
    model,
    previewError,
    actionError,
    clearErrors,
    isRetrying,
    refreshModel,
    handleDownloadError,
    handleRetry,
  } = useDhkDocumentState({ initialError, initialModel, onRefresh });

  const request: DocumentRequest = { classId, kind: "dhk" };
  const heroClass = classItem ?? model?.context ?? null;

  return (
    <main className="space-y-[13px]">
      <DocumentPageChrome
        activeTab="dhk"
        classId={classId}
        classItem={heroClass}
        description="Format resmi Daftar Hadir Kuliah 16 pertemuan dengan ruang tanda tangan peserta dan dosen pengampu."
        edit={edit}
        editOptionsError={editOptionsError}
        eyebrow="Operasional / dokumen presensi"
        title="Daftar Hadir Kuliah"
      />

      <DocumentPreviewPanel
        controls={
          <DhkExportControls
            clearErrors={clearErrors}
            handleDownloadError={handleDownloadError}
            isRetrying={isRetrying}
            model={model}
            refreshModel={refreshModel}
            request={request}
          />
        }
        description="Pratinjau mengikuti kelas yang sedang dibuka."
        headingId="dhk-preview-heading"
        title="Pratinjau Daftar Hadir Kuliah"
      >
        <DhkPreviewContent
          actionError={actionError}
          handleRetry={handleRetry}
          isRetrying={isRetrying}
          model={model}
          onRefresh={onRefresh}
          previewError={previewError}
        />
      </DocumentPreviewPanel>
    </main>
  );
}
