"use client";

import type { DocumentRequest } from "@/modules/operational-documents";
import { useState } from "react";

type DownloadFormat = "pdf" | "xlsx";

export function DocumentExportControls({
  classId,
  disabled,
  kind,
}: {
  classId: string;
  disabled: boolean;
  kind: DocumentRequest["kind"];
}): React.JSX.Element {
  const [format, setFormat] = useState<DownloadFormat>("pdf");
  const downloadPath = `/api/classes/${classId}/documents/${kind}?format=${format}`;

  return (
    <div
      aria-label="Kontrol dokumen"
      className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end"
      role="group"
    >
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
        <div className="grid min-w-0 gap-2 sm:w-44 sm:shrink-0">
          <label className="text-sm font-semibold text-slate-800" htmlFor={`format-${kind}`}>
            Format ekspor
          </label>
          <select
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
            disabled={disabled}
            id={`format-${kind}`}
            onChange={(event) => setFormat(event.currentTarget.value === "xlsx" ? "xlsx" : "pdf")}
            value={format}
          >
            <option value="pdf">PDF (.pdf)</option>
            <option value="xlsx">Excel (.xlsx)</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={disabled}
            onClick={() => window.print()}
            type="button"
          >
            Print
          </button>
          <button
            className="min-h-11 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={disabled}
            onClick={() => window.location.assign(downloadPath)}
            type="button"
          >
            Unduh Dokumen
          </button>
        </div>
      </div>
    </div>
  );
}
