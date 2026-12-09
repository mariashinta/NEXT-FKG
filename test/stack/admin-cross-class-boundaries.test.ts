import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createArchiveHistoryService,
  createArchiveRemoveService,
  createArchiveUploadService,
} from "@/modules/archive";
import type { ArchiveHistoryService, ArchiveMutation } from "@/modules/archive";
import {
  PostgresArchiveRepository,
  createSeaweedFsArchiveObjectStoreFromEnvironment,
} from "@/modules/archive/server";
import { findAdministratorByVerifiedAuthUserId } from "@/modules/identity";
import type { Administrator } from "@/modules/identity";
import { classesDataService } from "@/server/classes";
import { closeDatabase } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { dosen, kelasDosen, kelasMahasiswa, mahasiswa, nilai } from "@/server/db/schema";
import { gradesDataService } from "@/server/grades";
import {
  closeArchiveUploadFixtures,
  withTwoClassArchiveUploadFixture,
} from "./archive-upload-fixtures";
import { createQaAdministratorId } from "./master-data-fixtures";

let administrator: Administrator;

const pdfBytes = new TextEncoder().encode("%PDF-1.7 cross-class boundary payload");

function unwrapCompletedUpload(result: { ok: boolean; data?: ArchiveMutation }): string {
  if (!result.ok || result.data?.status !== "completed") {
    throw new Error("Expected archive upload in class A to complete.");
  }

  return result.data.archiveId;
}

async function seedClassAMembersAndUpload(
  actor: Administrator,
  classAId: string,
  programStudiId: string,
  lecturerId: string,
  studentId: string,
  uploadRequestId: string,
  uploadService: ReturnType<typeof createArchiveUploadService>,
): Promise<{ assignmentAId: string; archiveAId: string }> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

  await withIdentityRlsContext(actor.id, async (transaction) => {
    await transaction.insert(dosen).values({
      id: lecturerId,
      nip: `XC${suffix}`,
      nama: "Dosen Lintas Kelas",
      departemen: "Periodonsia",
      isActive: true,
    });

    await transaction.insert(mahasiswa).values({
      id: studentId,
      nim: `XM${suffix}`,
      nama: "Mahasiswa Lintas Kelas",
      angkatan: 9987,
      programStudiId,
      status: "aktif",
    });
  });

  const assigned = await classesDataService.addLecturers(actor, classAId, [lecturerId]);

  if (!assigned.ok) throw new Error("Expected lecturer assignment in class A.");

  const assignmentAId = assigned.data.lecturers[0]?.assignmentId;

  if (!assignmentAId) throw new Error("Expected assignment ID in class A.");

  const enrolled = await classesDataService.addStudents(actor, classAId, [studentId]);

  if (!enrolled.ok) throw new Error("Expected student enrollment in class A.");

  const gradeSaved = await gradesDataService.saveGradeEdits(actor, classAId, {
    rosterVersion: enrolled.data.rosterVersion,
    edits: [{ studentId, revision: null, method: "angka", numericGrade: 85 }],
  });

  expect(gradeSaved).toEqual({ ok: true, data: { savedCount: 1 } });

  const uploaded = await uploadService.upload(actor, {
    classId: classAId,
    kind: "dhk",
    requestId: uploadRequestId,
    file: new File([pdfBytes], "DHK_ClassA.pdf", { type: "application/pdf" }),
  });

  return { assignmentAId, archiveAId: unwrapCompletedUpload(uploaded) };
}

async function assertClassARemainsIntact(
  actor: Administrator,
  historyService: ArchiveHistoryService,
  classAId: string,
  archiveAId: string,
  assignmentAId: string,
  studentId: string,
): Promise<void> {
  const classAPreview = await historyService.openPreview(actor, classAId, archiveAId);

  if (!classAPreview.ok) throw new Error("Expected Class A archive preview to remain intact.");

  const previewBytes = new Uint8Array(await new Response(classAPreview.data.stream).arrayBuffer());

  expect(previewBytes).toEqual(pdfBytes);

  const classAContext = await classesDataService.getClassContext(actor, classAId);

  if (!classAContext.ok) throw new Error("Expected Class A context to remain readable.");

  expect(classAContext.data.lecturers.map((row) => row.assignmentId)).toEqual([assignmentAId]);

  const classARoster = await classesDataService.listActiveRoster(actor, classAId);

  if (!classARoster.ok) throw new Error("Expected Class A roster to remain readable.");

  expect(classARoster.data.students.map((student) => student.studentId)).toEqual([studentId]);

  const classAGrades = await gradesDataService.getGradeSheet(actor, classAId);

  if (!classAGrades.ok) throw new Error("Expected Class A grade sheet to remain readable.");

  expect(classAGrades.data.rows[0]?.grade).toMatchObject({ method: "angka", numericGrade: 85 });
}

describe("cross-class administrator boundary isolation", () => {
  beforeAll(async () => {
    const verifiedId = await createQaAdministratorId();
    const resolved = await findAdministratorByVerifiedAuthUserId(verifiedId);

    if (!resolved) throw new Error("The QA user must have an Administrator profile.");

    administrator = resolved;
  });

  afterAll(async () => {
    await closeDatabase();
    await closeArchiveUploadFixtures();
  });

  it("AC-UMUM.01 rejects cross-class archive, roster, assignment, and grade access without mutating source or target classes", async () => {
    const store = createSeaweedFsArchiveObjectStoreFromEnvironment();
    const repository = new PostgresArchiveRepository(store);
    const uploadService = createArchiveUploadService(repository);
    const historyService = createArchiveHistoryService(repository);
    const removeService = createArchiveRemoveService(repository);

    await withTwoClassArchiveUploadFixture(administrator, store, 9987, async (fixture, keys) => {
      const lecturerId = randomUUID();
      const studentId = randomUUID();
      const uploadRequestId = randomUUID();

      keys.push(`archive/${fixture.classAId}/${uploadRequestId}`);

      try {
        const seeded = await seedClassAMembersAndUpload(
          administrator,
          fixture.classAId,
          fixture.programStudiId,
          lecturerId,
          studentId,
          uploadRequestId,
          uploadService,
        );

        await expect(
          uploadService.upload(administrator, {
            classId: fixture.classAId.toUpperCase(),
            kind: "dhk",
            requestId: uploadRequestId,
            file: new File([pdfBytes], "DHK_ClassA.pdf", { type: "application/pdf" }),
          }),
        ).resolves.toEqual({
          ok: true,
          data: { status: "completed", archiveId: seeded.archiveAId },
        });

        await expect(
          uploadService.upload(administrator, {
            classId: fixture.classBId,
            kind: "dhk",
            requestId: uploadRequestId,
            file: new File([pdfBytes], "DHK_ClassA.pdf", { type: "application/pdf" }),
          }),
        ).resolves.toMatchObject({ ok: false, error: { code: "REQUEST_ID_CONFLICT" } });

        await expect(
          historyService.openPreview(administrator, fixture.classBId, seeded.archiveAId),
        ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

        await expect(
          removeService.remove(administrator, {
            classId: fixture.classBId,
            archiveId: seeded.archiveAId,
            requestId: randomUUID(),
          }),
        ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

        await expect(
          classesDataService.removeAssignment(
            administrator,
            fixture.classBId,
            seeded.assignmentAId,
          ),
        ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

        await expect(
          classesDataService.removeStudent(administrator, fixture.classBId, studentId),
        ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

        await expect(
          gradesDataService.saveGradeEdits(administrator, fixture.classBId, {
            rosterVersion: 0,
            edits: [{ studentId, revision: null, method: "angka", numericGrade: 10 }],
          }),
        ).resolves.toMatchObject({ ok: false, error: { code: "GRADE_SHEET_CONFLICT" } });

        await expect(historyService.listHistory(administrator, fixture.classBId)).resolves.toEqual({
          ok: true,
          data: [],
        });

        await assertClassARemainsIntact(
          administrator,
          historyService,
          fixture.classAId,
          seeded.archiveAId,
          seeded.assignmentAId,
          studentId,
        );
      } finally {
        await withIdentityRlsContext(administrator.id, async (transaction) => {
          await transaction.delete(nilai).where(eq(nilai.kelasId, fixture.classAId));
          await transaction
            .delete(kelasMahasiswa)
            .where(inArray(kelasMahasiswa.kelasId, [fixture.classAId, fixture.classBId]));
          await transaction
            .delete(kelasDosen)
            .where(inArray(kelasDosen.kelasId, [fixture.classAId, fixture.classBId]));
          await transaction.delete(mahasiswa).where(eq(mahasiswa.id, studentId));
          await transaction.delete(dosen).where(eq(dosen.id, lecturerId));
        });
      }
    });
  });
});
