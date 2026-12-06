import type { ClassContext } from "@/modules/classes";
import type { Administrator } from "@/modules/identity";
import { failure, success } from "@/modules/shared";
import type { Download, Result } from "@/modules/shared";
import { documentModelSchema, documentRequestSchema, downloadFormatSchema } from "./schemas";
import type {
  DocumentContext,
  DocumentRequest,
  DownloadFormat,
  OperationalDocumentModel,
  OperationalDocumentsDependencies,
  OperationalDocumentsService,
} from "./types";

const invalidRequestMessage = "Periksa kembali jenis dokumen dan identitas kelas.";
const internalErrorMessage = "Dokumen belum dapat dibuat. Coba lagi.";
const snapshotUnavailableMessage = "Data kelas belum dapat dibaca. Coba lagi.";
const emptyRosterMessage = "Kelas belum memiliki peserta aktif.";
const noSavedGradesMessage = "Belum ada nilai tersimpan untuk peserta aktif.";

function pickDocumentContext(context: ClassContext): DocumentContext {
  return {
    id: context.id,
    name: context.name,
    cohortYear: context.cohortYear,
    semester: context.semester,
    course: context.course,
    program: context.program,
    pjmk: context.pjmk,
    lecturers: context.lecturers,
  };
}

function validateModel(rawModel: OperationalDocumentModel): Result<OperationalDocumentModel> {
  const model = documentModelSchema.safeParse(rawModel);

  if (!model.success) return failure("INTERNAL_ERROR", internalErrorMessage);

  return success(model.data);
}

export function createOperationalDocumentsService({
  repository,
  classSnapshots,
  gradedSnapshots,
}: OperationalDocumentsDependencies): OperationalDocumentsService {
  async function getDhkModel(
    actor: Administrator,
    classId: string,
  ): Promise<Result<OperationalDocumentModel>> {
    const snapshot = await classSnapshots.getClassDocumentSnapshot(actor, classId);

    if (!snapshot.ok) {
      if (snapshot.error.code === "INTERNAL_ERROR") {
        return failure("DEPENDENCY_UNAVAILABLE", snapshotUnavailableMessage);
      }

      return snapshot;
    }

    if (snapshot.data.roster.students.length === 0) {
      return failure("EMPTY_ROSTER", emptyRosterMessage);
    }

    return validateModel({
      context: pickDocumentContext(snapshot.data.context),
      kind: "dhk",
      students: snapshot.data.roster.students,
      meetingCount: 16,
    });
  }

  async function getDhunModel(
    actor: Administrator,
    classId: string,
    examType: "uas" | "uts",
  ): Promise<Result<OperationalDocumentModel>> {
    if (!gradedSnapshots) {
      return failure("INTERNAL_ERROR", internalErrorMessage);
    }

    const snapshot = await gradedSnapshots.getGradedDocumentSnapshot(actor, classId);

    if (!snapshot.ok) {
      if (snapshot.error.code === "INTERNAL_ERROR") {
        return failure("DEPENDENCY_UNAVAILABLE", snapshotUnavailableMessage);
      }

      return snapshot;
    }

    const { rows } = snapshot.data.gradeSheet;

    if (rows.length === 0) {
      return failure("EMPTY_ROSTER", emptyRosterMessage);
    }

    return validateModel({
      context: pickDocumentContext(snapshot.data.context),
      kind: "dhun",
      examType,
      students: rows.map((row) => ({
        studentId: row.studentId,
        nim: row.nim,
        name: row.name,
        numericGrade: row.grade ? row.grade.numericGrade : null,
        letterGrade: row.grade ? row.grade.letterGrade : null,
      })),
    });
  }

  async function getFilledGradeFormModel(
    actor: Administrator,
    classId: string,
  ): Promise<Result<OperationalDocumentModel>> {
    if (!gradedSnapshots) {
      return failure("INTERNAL_ERROR", internalErrorMessage);
    }

    const snapshot = await gradedSnapshots.getGradedDocumentSnapshot(actor, classId);

    if (!snapshot.ok) {
      if (snapshot.error.code === "INTERNAL_ERROR") {
        return failure("DEPENDENCY_UNAVAILABLE", snapshotUnavailableMessage);
      }

      return snapshot;
    }

    const { rows } = snapshot.data.gradeSheet;

    if (rows.length === 0) {
      return failure("EMPTY_ROSTER", emptyRosterMessage);
    }

    if (!rows.some((row) => row.grade !== null)) {
      return failure("NO_SAVED_GRADES", noSavedGradesMessage);
    }

    return validateModel({
      context: pickDocumentContext(snapshot.data.context),
      kind: "filled-grade-form",
      students: rows.map((row) => ({
        studentId: row.studentId,
        nim: row.nim,
        name: row.name,
        numericGrade: row.grade ? row.grade.numericGrade : null,
        letterGrade: row.grade ? row.grade.letterGrade : null,
      })),
    });
  }

  async function getDocumentModel(
    actor: Administrator,
    request: DocumentRequest,
  ): Promise<Result<OperationalDocumentModel>> {
    const parsedRequest = documentRequestSchema.safeParse(request);

    if (!parsedRequest.success) {
      return failure("VALIDATION_ERROR", invalidRequestMessage);
    }

    if (parsedRequest.data.kind === "dhk") {
      return getDhkModel(actor, parsedRequest.data.classId);
    }

    if (parsedRequest.data.kind === "dhun") {
      return getDhunModel(actor, parsedRequest.data.classId, parsedRequest.data.examType);
    }

    if (parsedRequest.data.kind === "filled-grade-form" && gradedSnapshots) {
      return getFilledGradeFormModel(actor, parsedRequest.data.classId);
    }

    try {
      return success(repository.getDocumentModel(parsedRequest.data));
    } catch {
      return failure("INTERNAL_ERROR", internalErrorMessage);
    }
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
