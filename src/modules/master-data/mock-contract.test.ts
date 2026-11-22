import { describe, expect, it } from "vitest";
import { masterDataMocks, masterDtoSchema, programDtoSchema } from "./index";

describe("master-data mock contracts", () => {
  it("accepts the typed scaffold DTOs", () => {
    for (const mock of Object.values(masterDataMocks)) {
      expect(masterDtoSchema.safeParse(mock).success).toBe(true);
    }
  });

  it("rejects a deliberately invalid program mock", () => {
    const invalidProgram = { ...masterDataMocks.program, id: "invalid-id" };

    expect(programDtoSchema.safeParse(invalidProgram).success).toBe(false);
  });
});
