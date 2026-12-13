"use client";

import { useCallback, useState } from "react";
import { classNotice, classNoticeSuccess, classSecondaryButton } from "../../class-patterns";
import { ClassArchiveDeleteDialog } from "./class-archive-delete-dialog";
import { ClassArchiveHistoryPanel } from "./class-archive-history-panel";
import { ClassArchivePreviewDialog } from "./class-archive-preview-dialog";
import { ClassArchiveHeader, ClassArchiveStatusSummary } from "./class-archive-status-summary";
import type { ClassArchiveScreenProps } from "./class-archive-types";
import { ClassArchiveUploadDialog } from "./class-archive-upload-dialog";
import { useClassArchiveState } from "./use-class-archive-state";
import type { ArchiveScreenError } from "./class-archive-types";

function ClassArchiveNotices({
  error,
  isRefreshing,
  onRefresh,
  successMessage,
}: {
  error: ArchiveScreenError | null;
  isRefreshing: boolean;
  onRefresh?: () => Promise<boolean>;
  successMessage: string | null;
}): React.JSX.Element {
  return (
    <>
      {error ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] text-danger"
          role="alert"
        >
          <p className="min-w-0 flex-1 font-medium">{error.message}</p>
          {onRefresh ? (
            <button
              className={classSecondaryButton}
              disabled={isRefreshing}
              onClick={() => void onRefresh()}
              type="button"
            >
              {isRefreshing ? "Memuat ulang..." : "Coba lagi"}
            </button>
          ) : null}
        </div>
      ) : null}

      {successMessage ? (
        <p className={classNoticeSuccess} data-testid="archive-upload-success" role="status">
          {successMessage}
        </p>
      ) : null}
    </>
  );
}

function ClassArchiveOverlays({
  classItem,
  closeUpload,
  isUploadOpen,
  onCheckOperation,
  state,
}: {
  classItem: ClassArchiveScreenProps["classItem"];
  closeUpload: () => void;
  isUploadOpen: boolean;
  onCheckOperation?: ClassArchiveScreenProps["onCheckOperation"];
  state: ReturnType<typeof useClassArchiveState>;
}): React.JSX.Element {
  return (
    <>
      {isUploadOpen ? (
        <ClassArchiveUploadDialog
          canCheckOperation={Boolean(onCheckOperation)}
          className={classItem.name}
          feedback={state.feedback}
          fileError={state.fileError}
          isCheckingOperation={state.isCheckingOperation}
          isUploading={state.isUploading}
          onCheckOperation={state.checkPendingOperation}
          onClose={closeUpload}
          onSelectFile={state.selectFile}
          onSelectKind={state.selectKind}
          onSubmitUpload={state.submitUpload}
          pendingUpload={state.pendingUpload}
          selectedFile={state.selectedFile}
          selectedKind={state.selectedKind}
        />
      ) : null}

      {state.preview ? (
        <ClassArchivePreviewDialog
          className={classItem.name}
          onClose={state.closePreview}
          onRetry={state.retryPreview}
          preview={state.preview}
        />
      ) : null}

      {state.deleteTarget ? (
        <ClassArchiveDeleteDialog
          entry={state.deleteTarget}
          isDeleting={state.isDeleting}
          onCancel={state.cancelDelete}
          onConfirm={() => void state.confirmDelete()}
        />
      ) : null}
    </>
  );
}

export function ClassArchiveScreen(props: ClassArchiveScreenProps): React.JSX.Element {
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const closeUpload = useCallback(() => setIsUploadOpen(false), []);
  const state = useClassArchiveState(props, closeUpload);
  const successMessage = state.feedback?.tone === "success" ? state.feedback.message : null;

  function openUpload(): void {
    state.clearFeedback();
    setIsUploadOpen(true);
  }

  const onOpenUpload = props.onUpload ? openUpload : undefined;

  return (
    <main className="space-y-[13px]">
      <ClassArchiveHeader
        classItem={props.classItem}
        edit={props.edit}
        onOpenUpload={onOpenUpload}
      />

      <ClassArchiveNotices
        error={state.historyError}
        isRefreshing={state.isRefreshingHistory}
        onRefresh={props.onRefreshHistory ? state.refreshHistory : undefined}
        successMessage={successMessage}
      />

      {props.onUpload ? null : (
        <p className={classNotice}>
          Unggah dokumen belum tersedia. Halaman ini hanya menampilkan riwayat arsip kelas yang
          sudah tersimpan.
        </p>
      )}

      {state.hasLoadedHistory ? (
        <>
          <ClassArchiveStatusSummary summary={state.summary} />
          <ClassArchiveHistoryPanel
            canCheckOperation={Boolean(props.onCheckOperation)}
            checkingDeleteRequestId={state.checkingDeleteRequestId}
            deleteFeedback={state.deleteFeedback}
            entries={state.visibleEntries}
            kindFilter={state.kindFilter}
            onCheckPendingDelete={state.checkPendingDelete}
            onKindFilterChange={state.setKindFilter}
            onPreviewEntry={props.onLoadPreview ? state.openPreview : undefined}
            onRequestDeleteEntry={props.onRemove ? state.requestDelete : undefined}
            pendingDeletes={state.pendingDeletes}
            totalEntryCount={state.classEntries.length}
          />
        </>
      ) : null}

      <ClassArchiveOverlays
        classItem={props.classItem}
        closeUpload={closeUpload}
        isUploadOpen={isUploadOpen}
        onCheckOperation={props.onCheckOperation}
        state={state}
      />
    </main>
  );
}
