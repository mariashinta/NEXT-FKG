import { describe, expect, it } from "vitest";
import {
  administrator,
  createAssignmentService,
  firstLecturerId,
  secondLecturerId,
  thirdLecturerId,
  validAssignmentClassInput,
} from "./service-assignments-fixtures";

describe("class lecturer assignment service", () => {
  it("AC-KL-003.01 assigns one PJMK and replaces it without creating a second role", async () => {
    const service = createAssignmentService();
    const created = await service.createClass(administrator, validAssignmentClassInput);

    if (!created.ok) throw new Error("Class fixture must be created.");

    const initial = await service.setPjmk(administrator, created.data.id, firstLecturerId);
    const replaced = await service.setPjmk(administrator, created.data.id, secondLecturerId);
    const repeated = await service.setPjmk(administrator, created.data.id, secondLecturerId);

    expect(initial).toMatchObject({
      ok: true,
      data: { pjmk: { lecturer: { id: firstLecturerId } }, lecturers: [] },
    });
    expect(replaced).toMatchObject({
      ok: true,
      data: { pjmk: { lecturer: { id: secondLecturerId } }, lecturers: [] },
    });

    if (!replaced.ok || !repeated.ok) throw new Error("PJMK context must be returned.");

    expect(repeated.data.pjmk?.assignmentId).toBe(replaced.data.pjmk?.assignmentId);
  });

  it("AC-KL-003.02 adds all selected active lecturers to the class context", async () => {
    const service = createAssignmentService();
    const created = await service.createClass(administrator, validAssignmentClassInput);

    if (!created.ok) throw new Error("Class fixture must be created.");

    const pjmk = await service.setPjmk(administrator, created.data.id, firstLecturerId);

    const result = await service.addLecturers(administrator, created.data.id, [
      secondLecturerId,
      thirdLecturerId,
    ]);

    expect(pjmk.ok).toBe(true);
    expect(result).toMatchObject({
      ok: true,
      data: {
        pjmk: { lecturer: { id: firstLecturerId } },
        lecturers: [{ lecturer: { id: secondLecturerId } }, { lecturer: { id: thirdLecturerId } }],
      },
    });
  });

  it("AC-KL-003.03 removes only the selected Pengampu and returns the refreshed list", async () => {
    const service = createAssignmentService();
    const created = await service.createClass(administrator, validAssignmentClassInput);

    if (!created.ok) throw new Error("Class fixture must be created.");

    const added = await service.addLecturers(administrator, created.data.id, [
      secondLecturerId,
      thirdLecturerId,
    ]);

    if (!added.ok) throw new Error("Lecturer fixture must be assigned.");

    const selectedAssignment = added.data.lecturers.at(0);

    if (!selectedAssignment) throw new Error("A Pengampu assignment must be returned.");

    const removed = await service.removeAssignment(
      administrator,
      created.data.id,
      selectedAssignment.assignmentId,
    );

    expect(removed).toMatchObject({
      ok: true,
      data: { lecturers: [{ lecturer: { id: thirdLecturerId } }] },
    });
  });

  it("AC-KL-003.04 exposes Pengampu as the exam team without a separate examiner role", async () => {
    const service = createAssignmentService();
    const created = await service.createClass(administrator, validAssignmentClassInput);

    if (!created.ok) throw new Error("Class fixture must be created.");

    const result = await service.addLecturers(administrator, created.data.id, [secondLecturerId]);

    expect(result).toMatchObject({
      ok: true,
      data: { lecturers: [{ lecturer: { id: secondLecturerId } }] },
    });
    expect(result.ok && "examiners" in result.data).toBe(false);
  });

  it("AC-KL-003.05 returns and rereads the complete assignment team after each commit", async () => {
    const service = createAssignmentService();
    const created = await service.createClass(administrator, validAssignmentClassInput);

    if (!created.ok) throw new Error("Class fixture must be created.");

    await service.setPjmk(administrator, created.data.id, firstLecturerId);
    const saved = await service.addLecturers(administrator, created.data.id, [secondLecturerId]);
    const latest = await service.getClassContext(administrator, created.data.id);

    expect(saved).toMatchObject({
      ok: true,
      data: {
        pjmk: { lecturer: { id: firstLecturerId } },
        lecturers: [{ lecturer: { id: secondLecturerId } }],
      },
    });
    expect(latest).toMatchObject({
      ok: true,
      data: {
        pjmk: { lecturer: { id: firstLecturerId } },
        lecturers: [{ lecturer: { id: secondLecturerId } }],
      },
    });
  });
});
