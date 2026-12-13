"use client";

import { useRef, useState } from "react";
import type { UUID } from "@/modules/classes";
import type {
  DocumentContext,
  DocumentRequest,
  OperationalDocumentModel,
} from "@/modules/operational-documents";
import type { Result } from "@/modules/shared";
import type { DocumentScreenError } from "../documents/document-screen-parts";
import {
  type RefreshDocument,
  useDocumentScreenState,
} from "../documents/use-document-screen-state";

export type DhunDocumentModel = Extract<OperationalDocumentModel, { kind: "dhun" }>;

type DhunSyncSnapshot = {
  model: DhunDocumentModel | null;
  context: DocumentContext | null;
  examType: "uas" | "uts";
  errorCode: string | null;
};

function createDhunSyncSnapshot(
  initialModel: DhunDocumentModel | null,
  initialContext: DocumentContext | null,
  initialExamType: "uas" | "uts",
  initialError: DocumentScreenError | null,
): DhunSyncSnapshot {
  return {
    model: initialModel,
    context: initialModel ? initialModel.context : initialContext,
    examType: initialModel ? initialModel.examType : initialExamType,
    errorCode: initialError ? initialError.code : null,
  };
}

function syncSnapshotsMatch(left: DhunSyncSnapshot, right: DhunSyncSnapshot): boolean {
  return (
    left.model === right.model &&
    left.context === right.context &&
    left.examType === right.examType &&
    left.errorCode === right.errorCode
  );
}

function withUpdatedExamType(
  current: DhunDocumentModel | null,
  selected: "uas" | "uts",
): DhunDocumentModel | null {
  return current ? { ...current, examType: selected } : null;
}

function bindDhunRefresh(
  onRefresh: ((request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>) | undefined,
  classId: UUID,
  examType: "uas" | "uts",
): RefreshDocument | undefined {
  return onRefresh ? () => onRefresh({ classId, kind: "dhun", examType }) : undefined;
}

export function useDhunDocumentState({
  classId,
  initialContext = null,
  initialError,
  initialExamType = "uas",
  initialModel,
  onRefresh,
}: {
  classId: UUID;
  initialContext?: DocumentContext | null;
  initialError: DocumentScreenError | null;
  initialExamType?: "uas" | "uts";
  initialModel: DhunDocumentModel | null;
  onRefresh?: (request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>;
}) {
  const nextSnapshot = createDhunSyncSnapshot(
    initialModel,
    initialContext,
    initialExamType,
    initialError,
  );

  const [syncedDhunProps, setSyncedDhunProps] = useState<DhunSyncSnapshot>(nextSnapshot);
  const [examType, setExamType] = useState<"uas" | "uts">(nextSnapshot.examType);
  const [context, setContext] = useState<DocumentContext | null>(nextSnapshot.context);
  const [isSelectingExamType, setIsSelectingExamType] = useState(false);
  const requestSequenceRef = useRef(0);

  const state = useDocumentScreenState<DhunDocumentModel>({
    kind: "dhun",
    initialError,
    initialModel,
    refreshUnavailableMessage:
      "Pratinjau Daftar Hadir Ujian dan Nilai belum dapat disegarkan. Coba lagi.",
    onModelRefreshed: (refreshed) => setContext(refreshed.context),
  });

  if (!syncSnapshotsMatch(syncedDhunProps, nextSnapshot)) {
    setSyncedDhunProps(nextSnapshot);
    setExamType(nextSnapshot.examType);
    setContext(nextSnapshot.context);
    setIsSelectingExamType(false);
  }

  async function selectExamType(selected: "uas" | "uts"): Promise<void> {
    const url = new URL(window.location.href);

    url.searchParams.set("examType", selected);
    window.history.replaceState(null, "", url);

    const sequence = requestSequenceRef.current + 1;
    requestSequenceRef.current = sequence;

    setExamType(selected);
    state.clearErrors();
    state.setModel((current) => withUpdatedExamType(current, selected));

    const refresh = bindDhunRefresh(onRefresh, classId, selected);

    if (!refresh) return;

    setIsSelectingExamType(true);

    try {
      await state.refreshModel("preview", refresh, {
        isStale: () => requestSequenceRef.current !== sequence,
        showErrorInBannerWhenModelPresent: true,
      });
    } finally {
      if (requestSequenceRef.current === sequence) setIsSelectingExamType(false);
    }
  }

  function refreshBeforePrint(): Promise<boolean> {
    const sequence = requestSequenceRef.current + 1;
    requestSequenceRef.current = sequence;

    return state.refreshModel("print", bindDhunRefresh(onRefresh, classId, examType), {
      isStale: () => requestSequenceRef.current !== sequence,
    });
  }

  return {
    model: state.model,
    context: state.model ? state.model.context : context,
    examType,
    previewError: state.previewError,
    actionError: state.actionError,
    hasDownloadRetry: state.hasDownloadRetry,
    isRetrying: state.isRetrying,
    isSelectingExamType,
    clearErrors: state.clearErrors,
    selectExamType,
    refreshBeforePrint,
    handleDownloadError: state.handleDownloadError,
    handleRetry: () => state.handleRetry(bindDhunRefresh(onRefresh, classId, examType)),
  };
}
