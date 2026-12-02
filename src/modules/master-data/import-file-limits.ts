import { inflateRawSync } from "node:zlib";

export { MAX_IMPORT_SIZE_BYTES } from "./import-contract";

export const MAX_IMPORT_ROWS = 10_000;
export const MAX_IMPORT_COLUMNS = 64;
export const MAX_IMPORT_UNCOMPRESSED_BYTES = 25_000_000;
const maximumXlsxEntries = 256;

type CsvScanState = { columnCount: number; fieldStart: boolean; quoted: boolean };

type ZipDirectory = { entryCount: number; start: number; end: number };

type ZipEntry = {
  compressedSize: number;
  uncompressedSize: number;
  compressionMethod: number;
  flags: number;
  localHeaderOffset: number;
  nextOffset: number;
};

function advanceCsvScan(state: CsvScanState, character: string, nextCharacter: string): boolean {
  if (state.quoted) {
    if (character === '"' && nextCharacter === '"') return true;

    if (character === '"') state.quoted = false;

    return false;
  }

  if (character === '"' && state.fieldStart) {
    state.quoted = true;
  } else if (character === ",") {
    state.columnCount += 1;
    state.fieldStart = true;
  } else if (character === "\n" || character === "\r") {
    state.columnCount = 1;
    state.fieldStart = true;
  } else {
    state.fieldStart = false;
  }

  return false;
}

export function csvExceedsColumnLimit(csv: string): boolean {
  const state: CsvScanState = { columnCount: 1, fieldStart: true, quoted: false };

  for (let index = 0; index < csv.length; index += 1) {
    const escapedQuote = advanceCsvScan(state, csv[index], csv[index + 1] ?? "");

    if (escapedQuote) index += 1;

    if (state.columnCount > MAX_IMPORT_COLUMNS) return true;
  }

  return false;
}

function findEocdOffset(view: DataView, byteLength: number): number | null {
  const earliestEocd = Math.max(0, byteLength - 65_557);

  for (let offset = byteLength - 22; offset >= earliestEocd; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) return offset;
  }

  return null;
}

function readZipDirectory(view: DataView, eocdOffset: number): ZipDirectory | null {
  const diskNumber = view.getUint16(eocdOffset + 4, true);
  const directoryDisk = view.getUint16(eocdOffset + 6, true);
  const diskEntries = view.getUint16(eocdOffset + 8, true);
  const entryCount = view.getUint16(eocdOffset + 10, true);
  const directorySize = view.getUint32(eocdOffset + 12, true);
  const start = view.getUint32(eocdOffset + 16, true);
  const end = start + directorySize;
  const isSplit = diskNumber !== 0 || directoryDisk !== 0 || diskEntries !== entryCount;
  const usesZip64 = entryCount === 0xffff || directorySize === 0xffffffff || start === 0xffffffff;

  if (isSplit || usesZip64 || entryCount > maximumXlsxEntries || end > eocdOffset) {
    return null;
  }

  return { entryCount, start, end };
}

function readZipEntry(view: DataView, offset: number, directoryEnd: number): ZipEntry | null {
  if (offset + 46 > directoryEnd || view.getUint32(offset, true) !== 0x02014b50) return null;

  const flags = view.getUint16(offset + 8, true);
  const compressionMethod = view.getUint16(offset + 10, true);
  const compressedSize = view.getUint32(offset + 20, true);
  const uncompressedSize = view.getUint32(offset + 24, true);
  const nameLength = view.getUint16(offset + 28, true);
  const extraLength = view.getUint16(offset + 30, true);
  const commentLength = view.getUint16(offset + 32, true);
  const localHeaderOffset = view.getUint32(offset + 42, true);
  const nextOffset = offset + 46 + nameLength + extraLength + commentLength;

  const invalidEntry =
    (flags & 1) !== 0 ||
    compressedSize === 0xffffffff ||
    uncompressedSize === 0xffffffff ||
    localHeaderOffset === 0xffffffff ||
    nextOffset > directoryEnd;

  if (invalidEntry) return null;

  return {
    compressedSize,
    uncompressedSize,
    compressionMethod,
    flags,
    localHeaderOffset,
    nextOffset,
  };
}

function zipEntryMetadataMatches(view: DataView, entry: ZipEntry): boolean {
  const headerOffset = entry.localHeaderOffset;

  const localFlags = view.getUint16(headerOffset + 6, true);
  const localCompressionMethod = view.getUint16(headerOffset + 8, true);

  return (
    view.getUint32(headerOffset, true) === 0x04034b50 &&
    localFlags === entry.flags &&
    localCompressionMethod === entry.compressionMethod
  );
}

function zipEntrySizesMatch(view: DataView, entry: ZipEntry): boolean {
  const headerOffset = entry.localHeaderOffset;
  const localCompressedSize = view.getUint32(headerOffset + 18, true);
  const localUncompressedSize = view.getUint32(headerOffset + 22, true);
  const usesDataDescriptor = (entry.flags & 0x08) !== 0;

  const declaredSizesMatch =
    (localCompressedSize === 0 || localCompressedSize === entry.compressedSize) &&
    (localUncompressedSize === 0 || localUncompressedSize === entry.uncompressedSize);

  const headerSizesMatch =
    usesDataDescriptor ||
    (localCompressedSize === entry.compressedSize &&
      localUncompressedSize === entry.uncompressedSize);

  return declaredSizesMatch && headerSizesMatch;
}

function zipEntryDataOffset(
  view: DataView,
  entry: ZipEntry,
  directoryStart: number,
): number | null {
  const headerOffset = entry.localHeaderOffset;

  if (headerOffset + 30 > directoryStart) return null;

  if (!zipEntryMetadataMatches(view, entry) || !zipEntrySizesMatch(view, entry)) return null;

  const localNameLength = view.getUint16(headerOffset + 26, true);
  const localExtraLength = view.getUint16(headerOffset + 28, true);
  const dataOffset = headerOffset + 30 + localNameLength + localExtraLength;

  if (dataOffset + entry.compressedSize > directoryStart) {
    return null;
  }

  return dataOffset;
}

function compressedEntryWithinLimit(
  view: DataView,
  entry: ZipEntry,
  dataOffset: number,
  remainingBytes: number,
): boolean {
  if (entry.uncompressedSize > remainingBytes) return false;

  const compressedBytes = new Uint8Array(
    view.buffer,
    view.byteOffset + dataOffset,
    entry.compressedSize,
  );

  if (entry.compressionMethod === 0) {
    return entry.compressedSize === entry.uncompressedSize;
  }

  if (entry.compressionMethod !== 8) return false;

  try {
    const inflated = inflateRawSync(compressedBytes, {
      maxOutputLength: remainingBytes + 1,
    });

    return inflated.byteLength === entry.uncompressedSize && inflated.byteLength <= remainingBytes;
  } catch {
    return false;
  }
}

function zipEntryWithinLimit(
  view: DataView,
  entry: ZipEntry,
  directoryStart: number,
  remainingBytes: number,
): boolean {
  const dataOffset = zipEntryDataOffset(view, entry, directoryStart);

  return dataOffset !== null && compressedEntryWithinLimit(view, entry, dataOffset, remainingBytes);
}

function zipDirectoryWithinLimits(view: DataView, directory: ZipDirectory): boolean {
  let offset = directory.start;
  let uncompressedSize = 0;

  for (let entry = 0; entry < directory.entryCount; entry += 1) {
    const zipEntry = readZipEntry(view, offset, directory.end);

    if (!zipEntry) return false;

    const remainingBytes = MAX_IMPORT_UNCOMPRESSED_BYTES - uncompressedSize;

    if (!zipEntryWithinLimit(view, zipEntry, directory.start, remainingBytes)) return false;

    uncompressedSize += zipEntry.uncompressedSize;

    offset = zipEntry.nextOffset;
  }

  return offset <= directory.end;
}

export function xlsxArchiveWithinLimits(bytes: Uint8Array): boolean {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const eocdOffset = findEocdOffset(view, bytes.byteLength);

    if (eocdOffset === null) return false;

    const directory = readZipDirectory(view, eocdOffset);

    return directory !== null && zipDirectoryWithinLimits(view, directory);
  } catch {
    return false;
  }
}
