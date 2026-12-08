"use client";

import { useState } from "react";
import type { ArchiveEntry } from "@/modules/archive/client";
import {
  deriveArchiveStatusSummary,
  prependArchiveEntry,
  removeArchiveEntryById,
  selectClassArchiveEntries,
} from "./class-archive-helpers";
import type {
  ArchiveKindFilter,
  ArchiveScreenError,
  ClassArchiveScreenProps,
} from "./class-archive-types";
import { useClassArchiveDelete } from "./use-class-archive-delete";
import { useClassArchivePreview } from "./use-class-archive-preview";
import { useClassArchiveUpload } from "./use-class-archive-upload";

export function useClassArchiveState({
  classItem,
  initialEntries,
  initialError = null,
  initialLastChangedAt = null,
  onUpload,
  onLoadPreview,
  onRemove,
  onCheckOperation,
  onRefreshHistory,
}: ClassArchiveScreenProps) {
  const [entries, setEntries] = useState<ArchiveEntry[]>(initialEntries);
  const [lastChangedAt, setLastChangedAt] = useState<string | null>(initialLastChangedAt);
  const [hasLoadedHistory, setHasLoadedHistory] = useState(initialError === null);
  const [historyError, setHistoryError] = useState<ArchiveScreenError | null>(initialError);
  const [kindFilter, setKindFilter] = useState<ArchiveKindFilter>("semua");
  const [isRefreshingHistory, setIsRefreshingHistory] = useState(false);

  const classEntries = selectClassArchiveEntries(entries, classItem.id);
  const visibleEntries = selectClassArchiveEntries(entries, classItem.id, kindFilter);
  const summary = deriveArchiveStatusSummary(entries, classItem.id, lastChangedAt);

  async function refreshHistory(): Promise<boolean> {
    if (!onRefreshHistory) return true;

    setIsRefreshingHistory(true);

    try {
      const result = await onRefreshHistory();

      if (!result.ok) {
        setHistoryError(result.error);

        return false;
      }

      setEntries(result.data.entries);
      setLastChangedAt(result.data.lastChangedAt);
      setHasLoadedHistory(true);
      setHistoryError(null);

      return true;
    } catch {
      setHistoryError({
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Riwayat arsip belum dapat dimuat. Coba lagi.",
      });

      return false;
    } finally {
      setIsRefreshingHistory(false);
    }
  }

  async function applyCompletedUpload(fallbackEntry: ArchiveEntry): Promise<void> {
    if (!onRefreshHistory || !(await refreshHistory())) {
      setEntries((current) => prependArchiveEntry(current, fallbackEntry));
    }
  }

  async function applyCompletedDelete(archiveId: string): Promise<void> {
    if (!onRefreshHistory || !(await refreshHistory())) {
      setEntries((current) => removeArchiveEntryById(current, archiveId));
    }
  }

  const uploadState = useClassArchiveUpload({
    classId: classItem.id,
    onUpload,
    onCheckOperation,
    onCommitUploaded: applyCompletedUpload,
  });

  const previewState = useClassArchivePreview({
    classId: classItem.id,
    onLoadPreview,
  });

  const deleteState = useClassArchiveDelete({
    classId: classItem.id,
    onRemove,
    onCheckOperation,
    onCommitDeleted: applyCompletedDelete,
  });

  return {
    classEntries,
    visibleEntries,
    summary,
    hasLoadedHistory,
    historyError,
    kindFilter,
    isRefreshingHistory,
    setKindFilter,
    refreshHistory,
    ...uploadState,
    ...previewState,
    ...deleteState,
  };
}
