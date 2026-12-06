import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Download, Result } from "@/modules/shared";
import { documentModelSchema, documentRequestSchema, downloadFormatSchema } from "./schemas";
import type {
  DocumentRequest,
  DownloadFormat,
  OperationalDocumentModel,
  OperationalDocumentsDependencies,
  OperationalDocumentsService,
} from "./types";

const invalidRequestMessage = "Periksa kembali jenis dokumen dan identitas kelas.";
const internalErrorMessage = "Dokumen belum dapat dibuat. Coba lagi.";

export function createOperationalDocumentsService({
  repository,
  classSnapshots,
}: OperationalDocumentsDependencies): OperationalDocumentsService {
  async function getDocumentModel(
    actor: Administrator,
    request: DocumentRequest,
  ): Promise<Result<OperationalDocumentModel>> {
    const parsedRequest = documentRequestSchema.safeParse(request);

    if (!parsedRequest.success) {
      return failure("VALIDATION_ERROR", invalidRequestMessage);
    }

    if (parsedRequest.data.kind !== "dhk") {
      try {
        return success(repository.getDocumentModel(parsedRequest.data));
      } catch {
        return failure("INTERNAL_ERROR", internalErrorMessage);
      }
    }

    const snapshot = await classSnapshots.getClassDocumentSnapshot(
      actor,
      parsedRequest.data.classId,
    );

    if (!snapshot.ok) {
      if (snapshot.error.code === "INTERNAL_ERROR") {
        return failure("DEPENDENCY_UNAVAILABLE", "Data kelas belum dapat dibaca. Coba lagi.");
      }

      return snapshot;
    }

    if (snapshot.data.roster.students.length === 0) {
      return failure("EMPTY_ROSTER", "Kelas belum memiliki peserta aktif.");
    }

    const { context } = snapshot.data;

    const model = documentModelSchema.safeParse({
      context: {
        id: context.id,
        name: context.name,
        cohortYear: context.cohortYear,
        semester: context.semester,
        course: context.course,
        program: context.program,
        pjmk: context.pjmk,
        lecturers: context.lecturers,
      },
      kind: "dhk",
      students: snapshot.data.roster.students,
      meetingCount: 16,
    });

    if (!model.success) return failure("INTERNAL_ERROR", internalErrorMessage);

    return success(model.data);
  }

  return {
    getDocumentModel,
    async renderDownload(
      actor: Administrator,
      request: DocumentRequest,
      format: DownloadFormat,
    ): Promise<Result<Download>> {
      const parsedFormat = downloadFormatSchema.safeParse(format);

      if (!parsedFormat.success) return failure("VALIDATION_ERROR", "Format unduhan tidak sah.");

      const parsedRequest = documentRequestSchema.safeParse(request);

      if (!parsedRequest.success) return failure("VALIDATION_ERROR", invalidRequestMessage);

      const model = await getDocumentModel(actor, parsedRequest.data);

      if (!model.ok) return model;

      try {
        return success(
          await repository.renderDownload(parsedRequest.data, parsedFormat.data, model.data),
        );
      } catch {
        return failure("INTERNAL_ERROR", internalErrorMessage);
      }
    },
  };
}
