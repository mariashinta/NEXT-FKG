"use client";

import { ClassArchiveDeleteDialog } from "./class-archive-delete-dialog";
import { ClassArchiveHistoryPanel } from "./class-archive-history-panel";
import { ClassArchivePreviewDialog } from "./class-archive-preview-dialog";
import { ClassArchiveHeader, ClassArchiveStatusSummary } from "./class-archive-status-summary";
import type { ClassArchiveScreenProps } from "./class-archive-types";
import { ClassArchiveUploadPanel } from "./class-archive-upload-panel";
import { useClassArchiveState } from "./use-class-archive-state";

export function ClassArchiveScreen(props: ClassArchiveScreenProps): React.JSX.Element {
  const {
    classEntries,
    visibleEntries,
    summary,
    hasLoadedHistory,
    historyError,
    kindFilter,
    selectedKind,
    selectedFile,
    fileError,
    isUploading,
    isCheckingOperation,
    isRefreshingHistory,
    pendingUpload,
    feedback,
    preview,
    deleteTarget,
    isDeleting,
    checkingDeleteRequestId,
    pendingDeletes,
    deleteFeedback,
    setKindFilter,
    selectKind,
    selectFile,
    submitUpload,
    checkPendingOperation,
    refreshHistory,
    openPreview,
    retryPreview,
    closePreview,
    requestDelete,
    cancelDelete,
    confirmDelete,
    checkPendingDelete,
  } = useClassArchiveState(props);

  return (
    <main className="space-y-6">
      <ClassArchiveHeader classItem={props.classItem} />

      {historyError ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900"
          role="alert"
        >
          <p className="min-w-0 flex-1 font-medium">{historyError.message}</p>
          {props.onRefreshHistory ? (
            <button
              className="min-h-10 rounded-xl border border-rose-300 bg-white px-4 font-semibold text-rose-900 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isRefreshingHistory}
              onClick={() => void refreshHistory()}
              type="button"
            >
              {isRefreshingHistory ? "Memuat ulang..." : "Coba lagi"}
            </button>
          ) : null}
        </div>
      ) : null}

      {hasLoadedHistory ? (
        <>
          <ClassArchiveStatusSummary summary={summary} />
          {props.onUpload ? (
            <ClassArchiveUploadPanel
              canCheckOperation={Boolean(props.onCheckOperation)}
              className={props.classItem.name}
              feedback={feedback}
              fileError={fileError}
              isCheckingOperation={isCheckingOperation}
              isUploading={isUploading}
              onCheckOperation={checkPendingOperation}
              onSelectFile={selectFile}
              onSelectKind={selectKind}
              onSubmitUpload={submitUpload}
              pendingUpload={pendingUpload}
              selectedFile={selectedFile}
              selectedKind={selectedKind}
            />
          ) : (
            <section
              aria-labelledby="class-archive-upload-heading"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <h2 className="text-lg font-bold text-slate-950" id="class-archive-upload-heading">
                Unggah dokumen
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Unggah dokumen belum tersedia. Halaman ini hanya menampilkan riwayat arsip kelas
                yang sudah tersimpan.
              </p>
            </section>
          )}
          <ClassArchiveHistoryPanel
            canCheckOperation={Boolean(props.onCheckOperation)}
            checkingDeleteRequestId={checkingDeleteRequestId}
            deleteFeedback={deleteFeedback}
            entries={visibleEntries}
            kindFilter={kindFilter}
            onCheckPendingDelete={checkPendingDelete}
            onKindFilterChange={setKindFilter}
            onPreviewEntry={props.onLoadPreview ? openPreview : undefined}
            onRequestDeleteEntry={props.onRemove ? requestDelete : undefined}
            pendingDeletes={pendingDeletes}
            totalEntryCount={classEntries.length}
          />
        </>
      ) : null}

      {preview ? (
        <ClassArchivePreviewDialog
          className={props.classItem.name}
          onClose={closePreview}
          onRetry={retryPreview}
          preview={preview}
        />
      ) : null}

      {deleteTarget ? (
        <ClassArchiveDeleteDialog
          entry={deleteTarget}
          isDeleting={isDeleting}
          onCancel={cancelDelete}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </main>
  );
}
