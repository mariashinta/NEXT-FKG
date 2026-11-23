import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { PostgresCourseRepository } from "./postgres-course-repository";
import { createCourseService } from "./course-service";

const service = createCourseService(new PostgresCourseRepository());

describe("Mata Kuliah service validation", () => {
  it("AC-MD-003.02 rejects empty fields and malformed program identifiers", async () => {
    const result = await service.create(scaffoldAdministrator, {
      code: " ",
      name: "Mata Kuliah Uji",
      programId: "not-a-uuid",
    });

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([
          expect.objectContaining({ field: "code" }),
          expect.objectContaining({ field: "programId" }),
        ]),
      },
    });
  });

  it("AC-MD-003.03 rejects an empty update patch", async () => {
    const result = await service.update(
      scaffoldAdministrator,
      "68cc047d-0864-4207-a41b-1674139a1fac",
      {},
    );

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        issues: expect.arrayContaining([expect.objectContaining({ field: "changes" })]),
      },
    });
  });
});
