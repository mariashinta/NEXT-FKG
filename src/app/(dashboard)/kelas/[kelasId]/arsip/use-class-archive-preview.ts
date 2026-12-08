"use client";

import { useEffect, useRef, useState } from "react";
import type { ArchiveEntry, UUID } from "@/modules/archive/client";
import type { Result } from "@/modules/shared";
import type {
  ArchivePreviewContent,
  ArchiveScreenError,
  ClassArchivePreviewInput,
} from "./class-archive-types";

export type ArchivePreviewState = {
  entry: ArchiveEntry;
  isLoading: boolean;
  content: ArchivePreviewContent | null;
  error: ArchiveScreenError | null;
};

type UseClassArchivePreviewOptions = {
  classId: UUID;
  onLoadPreview?: (input: ClassArchivePreviewInput) => Promise<Result<ArchivePreviewContent>>;
};

const PREVIEW_UNAVAILABLE_ERROR: ArchiveScreenError = {
  code: "STORAGE_UNAVAILABLE",
  message: "Berkas arsip tidak dapat dibuka. Coba lagi.",
};

export function useClassArchivePreview({ classId, onLoadPreview }: UseClassArchivePreviewOptions) {
  const [preview, setPreview] = useState<ArchivePreviewState | null>(null);
  const activeContentRef = useRef<ArchivePreviewContent | null>(null);
  const requestSeqRef = useRef(0);

  function releaseActiveContent(): void {
    activeContentRef.current?.revoke?.();
    activeContentRef.current = null;
  }

  useEffect(() => {
    return () => {
      requestSeqRef.current += 1;
      releaseActiveContent();
    };
  }, []);

  async function loadEntryPreview(entry: ArchiveEntry): Promise<void> {
    if (!onLoadPreview) return;

    const requestId = requestSeqRef.current + 1;
    requestSeqRef.current = requestId;
    releaseActiveContent();
    setPreview({ entry, isLoading: true, content: null, error: null });

    try {
      const result = await onLoadPreview({
        classId,
        archiveId: entry.id,
        fileType: entry.fileType,
      });

      if (requestSeqRef.current !== requestId) {
        if (result.ok) result.data.revoke?.();

        return;
      }

      if (!result.ok) {
        setPreview({ entry, isLoading: false, content: null, error: result.error });

        return;
      }

      activeContentRef.current = result.data;
      setPreview({ entry, isLoading: false, content: result.data, error: null });
    } catch {
      if (requestSeqRef.current !== requestId) return;

      setPreview({ entry, isLoading: false, content: null, error: PREVIEW_UNAVAILABLE_ERROR });
    }
  }

  function closePreview(): void {
    requestSeqRef.current += 1;
    releaseActiveContent();
    setPreview(null);
  }

  function retryPreview(): void {
    if (!preview || preview.isLoading) return;

    void loadEntryPreview(preview.entry);
  }

  return {
    preview,
    openPreview: (entry: ArchiveEntry) => {
      void loadEntryPreview(entry);
    },
    retryPreview,
    closePreview,
  };
}
