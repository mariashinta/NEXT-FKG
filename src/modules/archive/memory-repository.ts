import { csvDownload } from "@/modules/shared";
import { mockArchiveCompleteness, mockPendingMutation } from "./mocks";
import type { Download } from "@/modules/shared";
import type {
  ArchiveCompleteness,
  ArchiveEntry,
  ArchiveMutation,
  ArchiveRepository,
  ArchiveScope,
  ArchiveSummaryRow,
  PrivateFile,
  UUID,
} from "./types";

export class MemoryArchiveRepository implements ArchiveRepository {
  upload(input: {
    classId: UUID;
    kind: "dhk" | "dhun";
    requestId: UUID;
    file: File;
  }): ArchiveMutation {
    return mockPendingMutation(input.requestId);
  }

  remove(input: { classId: UUID; archiveId: UUID; requestId: UUID }): ArchiveMutation {
    return mockPendingMutation(input.requestId);
  }

  getOperation(_classId: UUID, requestId: UUID): ArchiveMutation {
    return mockPendingMutation(requestId);
  }

  listHistory(_classId: UUID): ArchiveEntry[] {
    return [];
  }

  openPreview(_classId: UUID, _archiveId: UUID): PrivateFile {
    const bytes = Uint8Array.from([37, 80, 68, 70, 45]);

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });

    return {
      stream,
      size: bytes.byteLength,
      contentType: "application/pdf",
      fileName: "scaffold-preview.pdf",
    };
  }

  listArchiveSummary(_scope: ArchiveScope): ArchiveSummaryRow[] {
    return [];
  }

  getCompleteness(_scope: ArchiveScope): ArchiveCompleteness {
    return mockArchiveCompleteness();
  }

  exportArchiveSummary(_scope: ArchiveScope): Download {
    return csvDownload(
      "rekap-arsip.csv",
      "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n",
    );
  }
}
