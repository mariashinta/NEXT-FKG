import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { PostgresSemesterRepository } from "./postgres-semester-repository";
import { semesterChangesSchema, semesterInputSchema } from "./schemas";
import { createSemesterService } from "./semester-service";

const service = createSemesterService(new PostgresSemesterRepository());

describe("Semester service validation", () => {
  it("identifies the end year when a semester spans more than one academic year", () => {
    const result = semesterInputSchema.safeParse({
      startYear: 2031,
      endYear: 2033,
      term: "Ganjil",
      active: true,
    });

    expect(result).toMatchObject({
      success: false,
      error: { issues: expect.arrayContaining([expect.objectContaining({ path: ["endYear"] })]) },
    });
  });

  it("identifies an empty semester patch", () => {
    const result = semesterChangesSchema.safeParse({});

    expect(result).toMatchObject({
      success: false,
      error: { issues: expect.arrayContaining([expect.objectContaining({ path: ["changes"] })]) },
    });
  });

  it("rejects a year pair that does not span one academic year", async () => {
    const result = await service.create(scaffoldAdministrator, {
      startYear: 2031,
      endYear: 2033,
      term: "Ganjil",
      active: true,
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: [expect.objectContaining({ field: "endYear" })],
      },
    });
  });

  it("rejects an empty update patch", async () => {
    const result = await service.update(
      scaffoldAdministrator,
      "68cc047d-0864-4207-a41b-1674139a1fac",
      {},
    );

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: [expect.objectContaining({ field: "changes" })],
      },
    });
  });
});
