import { describe, expect, it } from "vitest";
import {
  administrator,
  createAssignmentService,
  firstLecturerId,
  inactiveLecturerId,
  secondLecturerId,
  validAssignmentClassInput,
} from "./service-assignments-fixtures";

describe("class lecturer assignment validation", () => {
  it("rejects invalid inputs and missing, inactive, duplicate, and PJMK removals", async () => {
    const service = createAssignmentService();
    const created = await service.createClass(administrator, validAssignmentClassInput);

    if (!created.ok) throw new Error("Class fixture must be created.");

    const invalidPjmk = await service.setPjmk(administrator, "invalid-id", firstLecturerId);

    const missingLecturer = await service.setPjmk(
      administrator,
      created.data.id,
      "f8d83f6d-2ded-4323-bb21-b7ab458579a8",
    );

    const inactivePjmk = await service.setPjmk(administrator, created.data.id, inactiveLecturerId);

    const invalidLecturers = await service.addLecturers(administrator, created.data.id, [
      secondLecturerId,
      secondLecturerId,
    ]);

    const emptyLecturers = await service.addLecturers(administrator, created.data.id, []);

    const missingClass = await service.addLecturers(
      administrator,
      "f8d83f6d-2ded-4323-bb21-b7ab458579a8",
      [secondLecturerId],
    );

    const inactivePengampu = await service.addLecturers(administrator, created.data.id, [
      inactiveLecturerId,
    ]);

    const added = await service.addLecturers(administrator, created.data.id, [secondLecturerId]);

    if (!added.ok) throw new Error("Lecturer fixture must be assigned.");

    const duplicate = await service.addLecturers(administrator, created.data.id, [
      secondLecturerId,
    ]);

    const assignedPjmk = await service.setPjmk(administrator, created.data.id, firstLecturerId);

    if (!assignedPjmk.ok) throw new Error("PJMK fixture must be assigned.");

    const pjmk = assignedPjmk.data.pjmk;

    if (!pjmk) throw new Error("PJMK assignment must be returned.");

    const removePjmk = await service.removeAssignment(
      administrator,
      created.data.id,
      pjmk.assignmentId,
    );

    const missingAssignment = await service.removeAssignment(
      administrator,
      created.data.id,
      "f8d83f6d-2ded-4323-bb21-b7ab458579a8",
    );

    expect(invalidPjmk).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR", issues: [expect.objectContaining({ field: "classId" })] },
    });
    expect(missingLecturer).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND", message: "Kelas, dosen, atau penugasan tidak ditemukan." },
    });
    expect(inactivePjmk).toMatchObject({
      ok: false,
      error: { code: "INVALID_TRANSITION", message: "Dosen nonaktif tidak dapat ditugaskan." },
    });
    expect(invalidLecturers).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: [expect.objectContaining({ field: "lecturerIds" })],
      },
    });
    expect(emptyLecturers).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: [expect.objectContaining({ field: "lecturerIds" })],
      },
    });
    expect(missingClass).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(inactivePengampu).toMatchObject({
      ok: false,
      error: { code: "INVALID_TRANSITION", message: "Dosen nonaktif tidak dapat ditugaskan." },
    });
    expect(duplicate).toMatchObject({
      ok: false,
      error: { code: "CONFLICT", message: "Dosen sudah memiliki peran yang sama pada kelas ini." },
    });
    expect(removePjmk).toMatchObject({ ok: false, error: { code: "INVALID_TRANSITION" } });

    if (removePjmk.ok) throw new Error("PJMK removal must be rejected.");

    expect(removePjmk.error.message).toBe("Hapus hanya tersedia untuk Dosen Pengampu.");
    expect(removePjmk.error.issues).toEqual([expect.objectContaining({ field: "assignmentId" })]);
    expect(missingAssignment).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });
});
