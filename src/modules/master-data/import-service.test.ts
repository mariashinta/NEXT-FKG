import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { createMasterDataService } from "./service";
import { MemoryMasterDataRepository } from "./memory-repository";

describe("master data import service", () => {
  it("does not report a valid student import as successful before storage is available", async () => {
    const service = createMasterDataService(new MemoryMasterDataRepository());

    const file = new File(
      ["nim,nama,kode_prodi,angkatan\n042111001,Sarah,PPDGS-KON,2026"],
      "students.csv",
    );

    const result = await service.importMasterRows(scaffoldAdministrator, "student", file);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "DEPENDENCY_UNAVAILABLE" },
    });
  });

  it("AC-MD-005.04 rejects malformed student imports before repository processing", async () => {
    const service = createMasterDataService(new MemoryMasterDataRepository());
    const file = new File(["nim,nama,kode_prodi\n042111001,Sarah,PPDGS-KON"], "students.csv");
    const result = await service.importMasterRows(scaffoldAdministrator, "student", file);

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });

  it("AC-MD-007.04 rejects corrupted lecturer imports before repository processing", async () => {
    const service = createMasterDataService(new MemoryMasterDataRepository());
    const file = new File(["not an XLSX workbook"], "lecturers.xlsx");
    const result = await service.importMasterRows(scaffoldAdministrator, "lecturer", file);

    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
  });
});
