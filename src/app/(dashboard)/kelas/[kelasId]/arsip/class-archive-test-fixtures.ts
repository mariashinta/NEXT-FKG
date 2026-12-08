import type { ArchiveEntry, ArchiveKind, ArchiveMutation, UUID } from "@/modules/archive";
import { classContextMock } from "@/modules/classes";
import type { ClassContext } from "@/modules/classes";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";

export const primaryArchiveClass: ClassContext = classContextMock;

export const otherArchiveClassId = "22222222-2222-4222-8222-222222222222";

export const validPdfBytes = new TextEncoder().encode("%PDF-1.7 arsip kelas payload");

export const validPngBytes = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01,
]);

export const validJpegBytes = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

export function createArchiveEntryFixture(
  overrides: Partial<ArchiveEntry> & { id: UUID; kind: ArchiveKind },
): ArchiveEntry {
  return {
    classId: primaryArchiveClass.id,
    fileName: overrides.kind === "dhk" ? "DHK_Kelas.pdf" : "DHUN_Kelas.png",
    fileSize: overrides.kind === "dhk" ? 145_200 : 88_400,
    fileType: overrides.kind === "dhk" ? "application/pdf" : "image/png",
    uploadedBy: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
    createdAt: "2026-12-01T08:00:00.000Z",
    ...overrides,
  };
}

export const completedArchiveContractResult = (archiveId: UUID): Result<ArchiveMutation> =>
  success({ status: "completed", archiveId });

export const pendingArchiveContractResult = (requestId: UUID): Result<ArchiveMutation> =>
  success({ status: "pending", requestId });

export const failedArchiveContractResult = (
  code = "STORAGE_UNAVAILABLE",
  message = "Penyimpanan arsip gagal. Mulai unggahan baru jika ingin mencoba lagi.",
): Result<ArchiveMutation> => success({ status: "failed", code, message });

export const rejectedArchiveContractResult = (
  code = "DEPENDENCY_UNAVAILABLE",
  message = "Arsip belum dapat dimuat. Coba lagi.",
): Result<ArchiveMutation> => failure(code, message);

export const mixedClassArchiveEntries: ArchiveEntry[] = [
  createArchiveEntryFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    kind: "dhk",
    fileName: "DHK_Pertama.pdf",
    createdAt: "2026-12-01T08:00:00.000Z",
  }),
  createArchiveEntryFixture({
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
    classId: otherArchiveClassId,
    kind: "dhk",
    fileName: "DHK_Kelas_Lain.pdf",
    createdAt: "2026-12-05T12:00:00.000Z",
  }),
  createArchiveEntryFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
    kind: "dhun",
    fileName: "DHUN_Revisi_A.jpg",
    fileType: "image/jpeg",
    createdAt: "2026-12-04T11:00:00.000Z",
  }),
  createArchiveEntryFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
    kind: "dhun",
    fileName: "DHUN_Pertama.png",
    createdAt: "2026-12-02T09:00:00.000Z",
  }),
  createArchiveEntryFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
    kind: "dhk",
    fileName: "DHK_Revisi.pdf",
    createdAt: "2026-12-03T10:00:00.000Z",
  }),
  createArchiveEntryFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5",
    kind: "dhun",
    fileName: "DHUN_Revisi_B.jpg",
    fileType: "image/jpeg",
    createdAt: "2026-12-04T11:00:00.000Z",
  }),
];
