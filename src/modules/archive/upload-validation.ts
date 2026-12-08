import type { ArchiveEntry, UUID } from "./types";

export const MAX_ARCHIVE_BYTES = 5_242_880;
export const MAX_ARCHIVE_FILENAME_LENGTH = 255;

export const ARCHIVE_FORMAT_AND_SIZE_GUIDE =
  "Gunakan berkas PDF, JPG, JPEG, atau PNG dengan ukuran maksimal 5 MB.";

export const ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE =
  "Penyimpanan arsip gagal. Mulai unggahan baru jika ingin mencoba lagi.";

export const ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE =
  "Penghapusan berkas arsip gagal. Mulai permintaan hapus baru jika ingin mencoba lagi.";

const allowedExtensionsByMime = new Map<ArchiveEntry["fileType"], readonly string[]>([
  ["application/pdf", [".pdf"]],
  ["image/jpeg", [".jpg", ".jpeg"]],
  ["image/png", [".png"]],
]);

export type ArchiveFileMetadata = {
  fileName: string;
  fileType: ArchiveEntry["fileType"];
  sizeBytes: number;
};

type FileValidationFailure = {
  ok: false;
  code: "VALIDATION_ERROR" | "FILE_TOO_LARGE" | "UNSUPPORTED_FILE_TYPE";
  message: string;
  field: string;
};

export type ArchiveFileMetadataResult =
  | { ok: true; data: ArchiveFileMetadata }
  | FileValidationFailure;

type FileValidationSuccess = {
  ok: true;
  data: ArchiveFileMetadata & {
    contentSha256: string;
    file: File;
  };
};

export type ArchiveFileValidationResult = FileValidationSuccess | FileValidationFailure;

export function createArchiveObjectKey(classId: UUID, requestId: UUID): string {
  return `archive/${classId.toLowerCase()}/${requestId.toLowerCase()}`;
}

export function sanitizeArchiveFileName(rawName: string): string {
  const withoutControls = [...rawName]
    .filter((character) => {
      const code = character.charCodeAt(0);

      return code >= 0x20 && code !== 0x7f;
    })
    .join("");

  const baseName = (withoutControls.split(/[/\\]/).pop() ?? "").trim().replace(/^\.+/, "");

  if (baseName.length <= MAX_ARCHIVE_FILENAME_LENGTH) {
    return baseName;
  }

  const dotIndex = baseName.lastIndexOf(".");

  if (dotIndex <= 0) {
    return baseName.slice(0, MAX_ARCHIVE_FILENAME_LENGTH).trim();
  }

  const extension = baseName.slice(dotIndex);
  const maxStemLength = Math.max(1, MAX_ARCHIVE_FILENAME_LENGTH - extension.length);
  const stem = baseName.slice(0, dotIndex).slice(0, maxStemLength).trimEnd();

  return stem ? `${stem}${extension}` : "";
}

function parseAllowedFileType(mimeType: string): ArchiveEntry["fileType"] | null {
  if (mimeType === "application/pdf" || mimeType === "image/jpeg" || mimeType === "image/png") {
    return mimeType;
  }

  return null;
}

function hasAllowedExtension(fileName: string, fileType: ArchiveEntry["fileType"]): boolean {
  const lowerName = fileName.toLowerCase();
  const extensions = allowedExtensionsByMime.get(fileType) ?? [];

  return extensions.some((extension) => lowerName.endsWith(extension));
}

function matchesPdfSignature(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

function matchesJpegSignature(bytes: Uint8Array): boolean {
  return bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function matchesPngSignature(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

function matchesArchiveSignature(fileType: ArchiveEntry["fileType"], bytes: Uint8Array): boolean {
  if (fileType === "application/pdf") return matchesPdfSignature(bytes);

  if (fileType === "image/jpeg") return matchesJpegSignature(bytes);

  return matchesPngSignature(bytes);
}

async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);

  const digest = await globalThis.crypto.subtle.digest("SHA-256", copy.buffer);

  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function checkArchiveByteSize(byteLength: number): FileValidationFailure | null {
  if (byteLength === 0) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      field: "file",
      message: `Berkas arsip tidak boleh kosong. ${ARCHIVE_FORMAT_AND_SIZE_GUIDE}`,
    };
  }

  if (byteLength > MAX_ARCHIVE_BYTES) {
    return {
      ok: false,
      code: "FILE_TOO_LARGE",
      field: "file",
      message: `Ukuran berkas melebihi batas maksimal 5 MB. ${ARCHIVE_FORMAT_AND_SIZE_GUIDE}`,
    };
  }

  return null;
}

export function validateArchiveFileMetadata(file: File): ArchiveFileMetadataResult {
  const sizeFailure = checkArchiveByteSize(file.size);

  if (sizeFailure) return sizeFailure;

  const fileType = parseAllowedFileType(file.type);
  const fileName = sanitizeArchiveFileName(file.name);

  if (!fileType || !fileName || !hasAllowedExtension(fileName, fileType)) {
    return {
      ok: false,
      code: "UNSUPPORTED_FILE_TYPE",
      field: "file",
      message: `Format berkas tidak didukung. ${ARCHIVE_FORMAT_AND_SIZE_GUIDE}`,
    };
  }

  return {
    ok: true,
    data: {
      fileName,
      fileType,
      sizeBytes: file.size,
    },
  };
}

export async function validateArchiveUploadFile(file: File): Promise<ArchiveFileValidationResult> {
  const metadata = validateArchiveFileMetadata(file);

  if (!metadata.ok) return metadata;

  const { fileName, fileType } = metadata.data;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const actualSizeFailure = checkArchiveByteSize(bytes.byteLength);

  if (actualSizeFailure) return actualSizeFailure;

  if (!matchesArchiveSignature(fileType, bytes)) {
    return {
      ok: false,
      code: "UNSUPPORTED_FILE_TYPE",
      field: "file",
      message: `Isi berkas tidak sesuai format. ${ARCHIVE_FORMAT_AND_SIZE_GUIDE}`,
    };
  }

  const contentSha256 = await computeSha256Hex(bytes);

  return {
    ok: true,
    data: {
      fileName,
      fileType,
      sizeBytes: bytes.byteLength,
      contentSha256,
      file: new File([bytes], fileName, { type: fileType }),
    },
  };
}
