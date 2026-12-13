"use client";

import type { ClassContext, UUID } from "@/modules/classes";
import type {
  DocumentContext,
  DocumentRequest,
  OperationalDocumentModel,
} from "@/modules/operational-documents";
import type { ApiError, Result } from "@/modules/shared";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";
import { DocumentExportControls } from "../documents/document-export-controls";
import {
  DocumentAlert,
  DocumentPageChrome,
  DocumentPreviewPanel,
  type DocumentScreenError,
} from "../documents/document-screen-parts";
import { DhunPreview } from "./dhun-preview";
import { type DhunDocumentModel, useDhunDocumentState } from "./use-dhun-document-state";

export type DhunDocumentScreenProps = {
  classId: UUID;
  classItem?: ClassContext | null;
  edit?: ClassInfoEditConfig | null;
  editOptionsError?: string | null;
  initialContext?: DocumentContext | null;
  initialError?: DocumentScreenError | null;
  initialExamType?: "uas" | "uts";
  initialModel: DhunDocumentModel | null;
  onRefresh?: (request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>;
};

const FALLBACK_ERROR: DocumentScreenError = {
  code: "INTERNAL_ERROR",
  message: "Pratinjau Daftar Hadir Ujian dan Nilai belum dapat dimuat. Coba lagi.",
};

function shouldDisableControls(
  model: DhunDocumentModel | null,
  isRetrying: boolean,
  isSelectingExamType: boolean,
): boolean {
  return !model || isRetrying || isSelectingExamType;
}

function DhunExportControls({
  clearErrors,
  disabled,
  examType,
  classId,
  handleDownloadError,
  refreshBeforePrint,
  selectExamType,
}: {
  classId: string;
  clearErrors: () => void;
  disabled: boolean;
  examType: "uas" | "uts";
  handleDownloadError: (error: ApiError, retry: () => void) => void;
  refreshBeforePrint: () => Promise<boolean>;
  selectExamType: (examType: "uas" | "uts") => void;
}): React.JSX.Element {
  return (
    <DocumentExportControls
      disabled={disabled}
      onBeforePrint={refreshBeforePrint}
      onClearError={clearErrors}
      onDownloadError={handleDownloadError}
      onDownloadSuccess={clearErrors}
      onExamTypeChange={selectExamType}
      request={{ classId, kind: "dhun", examType }}
    />
  );
}

function DhunPreviewContent({
  actionError,
  handleRetry,
  hasDownloadRetry,
  isRetrying,
  model,
  onRefresh,
  previewError,
}: {
  actionError: DocumentScreenError | null;
  handleRetry: () => void;
  hasDownloadRetry: boolean;
  isRetrying: boolean;
  model: DhunDocumentModel | null;
  onRefresh?: (request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>;
  previewError: DocumentScreenError | null;
}): React.JSX.Element {
  const fallbackError = previewError ?? FALLBACK_ERROR;
  const canRetry = onRefresh !== undefined || hasDownloadRetry;

  return (
    <>
      <p className="rounded-[9px] border border-[#d9e8f2] bg-[#f3f9fc] px-[13px] py-[11px] text-[10px] leading-[1.5] text-[#315c78]">
        Pilih jenis ujian. Dokumen menggabungkan presensi ujian dan nilai akhir mahasiswa.
      </p>
      {model ? (
        <>
          {actionError ? (
            <DocumentAlert
              error={actionError}
              isRetrying={isRetrying}
              onRetry={canRetry ? () => void handleRetry() : undefined}
            />
          ) : null}
          <DhunPreview model={model} />
        </>
      ) : (
        <DocumentAlert
          error={fallbackError}
          isRetrying={isRetrying}
          onRetry={onRefresh ? () => void handleRetry() : undefined}
        />
      )}
    </>
  );
}

export function DhunDocumentScreen({
  classItem = null,
  classId,
  edit = null,
  editOptionsError = null,
  initialContext = null,
  initialError = null,
  initialExamType = "uas",
  initialModel,
  onRefresh,
}: DhunDocumentScreenProps): React.JSX.Element {
  const {
    model,
    context,
    examType,
    previewError,
    actionError,
    hasDownloadRetry,
    isRetrying,
    isSelectingExamType,
    clearErrors,
    selectExamType,
    refreshBeforePrint,
    handleDownloadError,
    handleRetry,
  } = useDhunDocumentState({
    classId,
    initialContext,
    initialError,
    initialExamType,
    initialModel,
    onRefresh,
  });

  const heroClass = classItem ?? context ?? initialContext;
  const controlsDisabled = shouldDisableControls(model, isRetrying, isSelectingExamType);

  return (
    <main className="space-y-[13px]">
      <DocumentPageChrome
        activeTab="dhu"
        classId={classId}
        classItem={heroClass}
        description="Format terpadu presensi kehadiran ujian mahasiswa sekaligus daftar perolehan nilai akhir."
        edit={edit}
        editOptionsError={editOptionsError}
        eyebrow="Operasional / dokumen ujian & nilai"
        title="Daftar Hadir Ujian dan Nilai (DHUN)"
      />

      <DocumentPreviewPanel
        controls={
          <DhunExportControls
            classId={classId}
            clearErrors={clearErrors}
            disabled={controlsDisabled}
            examType={examType}
            handleDownloadError={handleDownloadError}
            refreshBeforePrint={refreshBeforePrint}
            selectExamType={selectExamType}
          />
        }
        description="Pratinjau mengikuti kelas yang sedang dibuka."
        headingId="dhun-preview-heading"
        title="Pratinjau Daftar Hadir Ujian dan Nilai"
      >
        <DhunPreviewContent
          actionError={actionError}
          handleRetry={handleRetry}
          hasDownloadRetry={hasDownloadRetry}
          isRetrying={isRetrying}
          model={model}
          onRefresh={onRefresh}
          previewError={previewError}
        />
      </DocumentPreviewPanel>
    </main>
  );
}
