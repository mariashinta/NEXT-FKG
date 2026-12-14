"use client";

import { useState } from "react";
import type { AttendanceScan } from "@/modules/attendance";
import { ATTENDANCE_FORMAT_GUIDE, formatAttendanceTimestamp } from "@/modules/attendance/client";
import {
  classCard,
  classPrimaryButton,
  classSmallButton,
  classTableHeadCell,
  classTableRow,
  classTableCell,
} from "../../class-patterns";
import { AttendancePreviewDialog } from "./attendance-preview-dialog";
import { printScan } from "./attendance-print";
import type { AttendanceUploadHandler } from "./attendance-types";

const acceptedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

export function AttendanceScanCard({
  classId,
  scans,
  loadError,
  onUpload,
  onUploaded,
}: {
  classId: string;
  scans: AttendanceScan[];
  loadError?: string;
  onUpload: AttendanceUploadHandler;
  onUploaded: (scan: AttendanceScan) => void;
}): React.JSX.Element {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<AttendanceScan | null>(null);
  const inputId = "attendance-scan-file";

  async function submit(form: HTMLFormElement): Promise<void> {
    if (isUploading) return;

    const input = form.elements.namedItem("file");
    const file = input instanceof HTMLInputElement ? input.files?.[0] : undefined;

    setError(null);

    if (!file) {
      setError("Pilih berkas scan terlebih dahulu.");

      return;
    }

    if (!acceptedTypes.has(file.type) || file.size > 5_242_880) {
      setError("Gunakan PDF, JPG, JPEG, atau PNG hingga 5 MB.");

      return;
    }

    setIsUploading(true);

    try {
      const result = await onUpload(file);

      if (!result.ok) {
        setError(result.error.message);

        return;
      }

      form.reset();
      onUploaded(result.data);
    } catch {
      setError("Scan belum dapat diunggah. Coba lagi.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <section aria-labelledby="attendance-scan-heading" className={`${classCard} p-[18px]`}>
      <header>
        <h2
          className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
          id="attendance-scan-heading"
        >
          Daftar Hadir Dosen Mengajar
        </h2>
        <p className="mt-1 text-[10px] text-muted">
          Unggah daftar hadir. Pratinjau dan cetak tersedia pada setiap berkas.
        </p>
      </header>

      {loadError ? (
        <p
          className="mt-3 rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] text-danger"
          role="alert"
        >
          Riwayat scan belum dapat dimuat. {loadError}
        </p>
      ) : null}

      <form
        className="mt-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(event.currentTarget);
        }}
      >
        <label className="text-[11px] font-bold text-[#506174]" htmlFor={inputId}>
          Unggah scan daftar hadir
        </label>
        <div className="mt-1.5 flex flex-wrap items-stretch gap-2.5 sm:flex-nowrap">
          <input
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-[#dce4eb] bg-white px-[11px] py-[9px] text-base text-ink outline-none transition file:mr-2 file:rounded file:border-0 file:bg-[#f2f5f7] file:px-2 file:py-1 file:text-[10px] file:font-bold file:text-navy focus:border-blue focus:ring-4 focus:ring-blue-pale"
            disabled={isUploading}
            id={inputId}
            name="file"
            type="file"
          />
          <button className={classPrimaryButton} disabled={isUploading} type="submit">
            {isUploading ? "Mengunggah..." : "Unggah scan"}
          </button>
        </div>
        <p className="mt-1.5 text-[9px] text-muted">{ATTENDANCE_FORMAT_GUIDE}</p>
      </form>

      {error ? (
        <p
          className="mt-3 rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium text-danger"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-left">
          <caption className="sr-only">Riwayat scan daftar hadir dosen</caption>
          <thead>
            <tr>
              <th className={classTableHeadCell} scope="col">
                Nama berkas
              </th>
              <th className={classTableHeadCell} scope="col">
                Diunggah
              </th>
              <th className={classTableHeadCell} scope="col">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {scans.map((scan) => (
              <tr className={classTableRow} key={scan.id}>
                <td className={`${classTableCell} break-all font-semibold`}>{scan.fileName}</td>
                <td className={`${classTableCell} whitespace-nowrap text-muted`}>
                  {formatAttendanceTimestamp(scan.createdAt)}
                </td>
                <td className={classTableCell}>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      aria-label={`Pratinjau ${scan.fileName}`}
                      className={classSmallButton}
                      onClick={() => setPreview(scan)}
                      type="button"
                    >
                      Pratinjau
                    </button>
                    <button
                      aria-label={`Cetak ${scan.fileName}`}
                      className={classSmallButton}
                      onClick={() => {
                        setError(null);
                        printScan(classId, scan, setError);
                      }}
                      type="button"
                    >
                      Cetak
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {scans.length === 0 ? (
        <p className="mt-3 text-[10px] text-muted">Belum ada scan untuk kelas ini.</p>
      ) : null}

      {preview ? (
        <AttendancePreviewDialog
          classId={classId}
          onClose={() => setPreview(null)}
          scan={preview}
        />
      ) : null}
    </section>
  );
}
