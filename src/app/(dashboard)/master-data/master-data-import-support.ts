import { z } from "zod";
import type { ImportKind, ImportPreview, ImportReport } from "@/modules/master-data";
import { MAX_IMPORT_SIZE_BYTES } from "@/modules/master-data/import-contract";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";

export const importPath = "/api/master-data/imports";

export const screenCopy: Record<
  ImportKind,
  {
    label: string;
    identifierLabel: string;
    departmentLabel: string | null;
    backHref: string;
    fileLabel: string;
    description: string;
    formatTitle: string;
    formatNotice: string;
    reportTitle: string;
    reportCaption: string;
    previewCaption: string;
    confirmLabel: string;
    requiredColumns: string;
    optionalColumns: string;
    dropzonePrompt: string;
    dropzoneHint: string;
    emptyFileGuidance: string;
  }
> = {
  student: {
    label: "Mahasiswa",
    identifierLabel: "NIM",
    departmentLabel: null,
    backHref: "/master-data/mahasiswa",
    fileLabel: "Berkas mahasiswa",
    description: "Unggah CSV atau Excel. Baris valid disimpan, NIM ganda dilewati.",
    formatTitle: "Format berkas",
    formatNotice: "Berkas rusak atau kolom wajib hilang ditolak seluruhnya dengan pesan perbaikan.",
    reportTitle: "Hasil pemeriksaan baris",
    reportCaption: "Baris valid disimpan; baris gagal dilaporkan dengan nomor dan alasan.",
    previewCaption: "Periksa baris sebelum menyimpan. Baris duplikat dan gagal tidak diimpor.",
    confirmLabel: "Impor baris valid",
    requiredColumns: "NIM, nama, angkatan, dan kode prodi",
    optionalColumns: "status, email, serta no. telepon",
    dropzonePrompt: "Seret berkas ke sini atau pilih berkas",
    dropzoneHint: "CSV atau XLSX, maksimal 5 MB. Pratinjau tampil sebelum impor.",
    emptyFileGuidance: "Isi templat dengan data mahasiswa sebelum mengunggahnya.",
  },
  lecturer: {
    label: "Dosen",
    identifierLabel: "NIP",
    departmentLabel: "Departemen",
    backHref: "/master-data/dosen",
    fileLabel: "Berkas dosen",
    description: "Impor data massal dosen FKG dengan format: NIP, Nama, dan Departemen.",
    formatTitle: "Templat data",
    formatNotice: "Berkas rusak atau kolom wajib hilang ditolak seluruhnya dengan pesan perbaikan.",
    reportTitle: "Hasil validasi impor",
    reportCaption: "Nomor baris dan validasi tercantum dalam laporan.",
    previewCaption: "Periksa baris sebelum menyimpan. Baris duplikat dan gagal tidak diimpor.",
    confirmLabel: "Impor baris valid",
    requiredColumns: "NIP, nama, dan departemen",
    optionalColumns: "",
    dropzonePrompt: "Seret berkas atau pilih berkas",
    dropzoneHint: "CSV atau XLSX, maksimal 5 MB. Pratinjau tampil sebelum impor.",
    emptyFileGuidance: "Isi templat dengan data dosen sebelum mengunggahnya.",
  },
};

export type ImportScreenCopy = (typeof screenCopy)[ImportKind];

export type ImportProblem = { message: string; guidance: string };

const importReportSchema = z.object({
  inserted: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  issues: z.array(
    z.object({
      row: z.number().int().positive(),
      field: z.string(),
      message: z.string(),
    }),
  ),
});

const importPreviewSchema = z.object({
  valid: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  invalid: z.number().int().nonnegative(),
  rows: z.array(
    z.object({
      row: z.number().int().positive(),
      identifier: z.string(),
      name: z.string(),
      department: z.string().nullable(),
      outcome: z.enum(["valid", "skipped", "failed"]),
      reason: z.string().nullable(),
    }),
  ),
});

const importedResponseSchema = z.object({ data: importReportSchema });

const previewedResponseSchema = z.object({ data: importPreviewSchema });

const importErrorResponseSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});

export function problemForFile(file: File, kind: ImportKind): ImportProblem | null {
  if (!/\.(csv|xlsx)$/i.test(file.name)) {
    return {
      message: "Gunakan berkas CSV atau XLSX.",
      guidance: "Pilih berkas dengan format CSV atau XLSX.",
    };
  }

  if (file.size > MAX_IMPORT_SIZE_BYTES) {
    return {
      message: "Ukuran berkas melebihi 5 MB.",
      guidance: "Pilih berkas berukuran 5 MB atau kurang.",
    };
  }

  if (file.size === 0) {
    return {
      message: "Berkas impor kosong.",
      guidance: screenCopy[kind].emptyFileGuidance,
    };
  }

  return null;
}

export function guidanceForImportError(code: string): string {
  if (code === "VALIDATION_ERROR")
    return "Periksa templat dan pastikan semua kolom wajib tersedia.";

  if (code === "FILE_TOO_LARGE") return "Pilih berkas berukuran 5 MB atau kurang.";

  if (code === "UNSUPPORTED_FILE_TYPE") return "Pilih berkas CSV atau XLSX.";

  return "Periksa koneksi lalu coba kembali.";
}

async function postImportForm(url: string, file: File): Promise<Result<unknown>> {
  const formData = new FormData();
  formData.set("file", file);

  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      body: formData,
    });
  } catch {
    return failure("DEPENDENCY_UNAVAILABLE", "Impor tidak dapat diproses. Coba lagi.");
  }

  let body: unknown;

  try {
    body = await response.json();
  } catch {
    return failure("INTERNAL_ERROR", "Laporan impor tidak dapat dibaca. Coba lagi.");
  }

  if (!response.ok) {
    const parsedError = importErrorResponseSchema.safeParse(body);

    return parsedError.success
      ? failure(parsedError.data.error.code, parsedError.data.error.message)
      : failure("INTERNAL_ERROR", "Impor tidak dapat diproses. Coba lagi.");
  }

  return success(body);
}

export async function previewImport(kind: ImportKind, file: File): Promise<Result<ImportPreview>> {
  const result = await postImportForm(`${importPath}/${kind}/preview`, file);

  if (!result.ok) return result;

  const parsed = previewedResponseSchema.safeParse(result.data);

  return parsed.success
    ? success(parsed.data.data)
    : failure("INTERNAL_ERROR", "Pratinjau impor tidak dapat dibaca. Coba lagi.");
}

export async function submitImport(kind: ImportKind, file: File): Promise<Result<ImportReport>> {
  const result = await postImportForm(`${importPath}/${kind}`, file);

  if (!result.ok) return result;

  const parsed = importedResponseSchema.safeParse(result.data);

  return parsed.success
    ? success(parsed.data.data)
    : failure("INTERNAL_ERROR", "Laporan impor tidak dapat dibaca. Coba lagi.");
}
