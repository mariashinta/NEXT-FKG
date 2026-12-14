"use client";

import { useCallback, useRef } from "react";
import { AuthorizedPdfPreview } from "@/components/authorized-pdf-preview";
import type { AttendanceScan } from "@/modules/attendance";
import { previewScanUrl } from "./attendance-types";

/** Render one selected scan and open the browser print dialog once it is ready. */
export function AttendancePrintView({
  classId,
  scan,
}: {
  classId: string;
  scan: AttendanceScan;
}): React.JSX.Element {
  const hasPrinted = useRef(false);

  const triggerPrint = useCallback(() => {
    if (hasPrinted.current) return;

    hasPrinted.current = true;
    window.requestAnimationFrame(() => window.print());
  }, []);

  const src = previewScanUrl(classId, scan.id);

  return (
    <main className="mx-auto max-w-[min(96vw,60rem)] p-4 print:max-w-none print:p-0">
      <h1 className="mb-3 font-heading text-[16px] font-bold text-ink print:hidden">
        Cetak {scan.fileName}
      </h1>
      {scan.fileType === "application/pdf" ? (
        <AuthorizedPdfPreview
          label={`Pratinjau PDF ${scan.fileName}`}
          onRendered={triggerPrint}
          src={src}
        />
      ) : (
        <div className="flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={`Pratinjau ${scan.fileName}`}
            className="max-w-full object-contain"
            onLoad={triggerPrint}
            src={src}
          />
        </div>
      )}
    </main>
  );
}
