import ExcelJS from "exceljs";
import { Readable } from "node:stream";
import type { DownloadFormat, ImportKind, ParsedMasterImport } from "./types";
import {
  csvExceedsColumnLimit,
  MAX_IMPORT_COLUMNS,
  MAX_IMPORT_ROWS,
  MAX_IMPORT_SIZE_BYTES,
  xlsxArchiveWithinLimits,
} from "./import-file-limits";
import { z } from "zod";

export type ImportFileReadResult =
  | { ok: true; data: ParsedMasterImport }
  | { ok: false; error: { code: string; message: string } };

export const studentImportHeaders = [
  "nim",
  "nama",
  "kode_prodi",
  "angkatan",
  "status",
  "email",
  "no_telepon",
] as const;

export const lecturerImportHeaders = ["nip", "nama", "departemen"] as const;

const studentRequiredHeaders = studentImportHeaders.slice(0, 4);
const lecturerRequiredHeaders = lecturerImportHeaders;

function importError(code: string, message: string): ImportFileReadResult {
  return { ok: false, error: { code, message } };
}

const numericCellSchema = z.number();

function readCellText(cell: ExcelJS.Cell): string {
  const value = cell.value;

  if (value === null || value === undefined) return "";

  const parsedNumber = numericCellSchema.safeParse(value);

  if (parsedNumber.success) {
    const integerFormat = (cell.numFmt ?? "General").split(";")[0];

    if (Number.isInteger(parsedNumber.data) && /^0+$/.test(integerFormat)) {
      return String(parsedNumber.data).padStart(integerFormat.length, "0");
    }

    return cell.text;
  }

  return cell.text;
}

function parseRows(kind: ImportKind, worksheet: ExcelJS.Worksheet): ImportFileReadResult {
  if (worksheet.rowCount > MAX_IMPORT_ROWS + 1 || worksheet.columnCount > MAX_IMPORT_COLUMNS) {
    return importError("VALIDATION_ERROR", "Berkas melebihi batas jumlah baris atau kolom.");
  }

  const sourceRows: { row: number; values: string[] }[] = [];

  worksheet.eachRow({ includeEmpty: true }, (sourceRow) => {
    sourceRows.push({
      row: sourceRow.number,
      values: Array.from({ length: sourceRow.cellCount }, (_, index) =>
        readCellText(sourceRow.getCell(index + 1)),
      ),
    });
  });

  const headerRow = sourceRows[0];

  if (!headerRow) return importError("VALIDATION_ERROR", "Berkas impor tidak memiliki header.");

  const headers = headerRow.values.map((value) => value.trim().toLowerCase());
  const requiredHeaders = kind === "student" ? studentRequiredHeaders : lecturerRequiredHeaders;

  if (
    new Set(headers).size !== headers.length ||
    requiredHeaders.some((header) => !headers.includes(header))
  ) {
    return importError("VALIDATION_ERROR", "Kolom wajib tidak lengkap atau berulang.");
  }

  const rows = sourceRows.slice(1).flatMap(({ row, values }) => {
    if (values.every((value) => value.trim() === "")) return [];

    return [
      {
        row,
        values: Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])),
      },
    ];
  });

  if (kind === "student") {
    return {
      ok: true,
      data: {
        kind,
        rows: rows.map(({ row, values }) => ({
          row,
          nim: values["nim"] ?? "",
          name: values["nama"] ?? "",
          programCode: values["kode_prodi"] ?? "",
          cohortYear: values["angkatan"] ?? "",
          status: values["status"] ?? "",
          email: values["email"] ?? "",
          phone: values["no_telepon"] ?? "",
        })),
      },
    };
  }

  return {
    ok: true,
    data: {
      kind,
      rows: rows.map(({ row, values }) => ({
        row,
        nip: values["nip"] ?? "",
        name: values["nama"] ?? "",
        department: values["departemen"] ?? "",
      })),
    },
  };
}

export async function readMasterImportFile(
  kind: ImportKind,
  format: DownloadFormat,
  bytes: Uint8Array,
): Promise<ImportFileReadResult> {
  if (bytes.byteLength === 0) {
    return importError("VALIDATION_ERROR", "Berkas impor kosong.");
  }

  if (bytes.byteLength > MAX_IMPORT_SIZE_BYTES) {
    return importError("FILE_TOO_LARGE", "Ukuran berkas melebihi 5 MB.");
  }

  if (format !== "csv" && format !== "xlsx") {
    return importError("UNSUPPORTED_FILE_TYPE", "Gunakan berkas CSV atau XLSX.");
  }

  try {
    const workbook = new ExcelJS.Workbook();
    let worksheet: ExcelJS.Worksheet;

    if (format === "csv") {
      const csv = new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");

      if (csvExceedsColumnLimit(csv)) {
        return importError("VALIDATION_ERROR", "Berkas melebihi batas 64 kolom.");
      }

      worksheet = await workbook.csv.read(Readable.from([csv]), {
        map: (value) => value,
        parserOptions: { ignoreEmpty: false, maxRows: MAX_IMPORT_ROWS + 2 },
      });
    } else {
      if (!xlsxArchiveWithinLimits(bytes)) {
        return importError(
          "VALIDATION_ERROR",
          "Struktur XLSX tidak sah atau melebihi batas pemrosesan.",
        );
      }

      await workbook.xlsx.load(new Uint8Array(bytes).buffer);
      worksheet = workbook.worksheets[0];

      if (!worksheet) {
        return importError("VALIDATION_ERROR", "Berkas XLSX tidak memiliki lembar kerja.");
      }
    }

    return parseRows(kind, worksheet);
  } catch {
    return importError("VALIDATION_ERROR", "Berkas impor rusak atau tidak dapat dibaca.");
  }
}

export async function readMasterImportUpload(
  kind: ImportKind,
  file: File,
): Promise<ImportFileReadResult> {
  if (file.size === 0) {
    return importError("VALIDATION_ERROR", "Berkas impor kosong.");
  }

  if (file.size > MAX_IMPORT_SIZE_BYTES) {
    return importError("FILE_TOO_LARGE", "Ukuran berkas melebihi 5 MB.");
  }

  const extension = file.name.toLowerCase().split(".").at(-1);

  if (extension !== "csv" && extension !== "xlsx") {
    return importError("UNSUPPORTED_FILE_TYPE", "Gunakan berkas CSV atau XLSX.");
  }

  try {
    return await readMasterImportFile(kind, extension, new Uint8Array(await file.arrayBuffer()));
  } catch {
    return importError("VALIDATION_ERROR", "Berkas impor rusak atau tidak dapat dibaca.");
  }
}
