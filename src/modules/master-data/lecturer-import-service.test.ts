import { describe, expect, it } from "vitest";
import { scaffoldAdministrator } from "@/modules/identity";
import { createLecturerImportService } from "./lecturer-import-service";
import type { LecturerImportCandidate } from "./lecturer-import-repository";

describe("lecturer import service", () => {
  it("AC-MD-007.02 reports invalid lecturer fields and stores only valid rows", async () => {
    let storedRows: LecturerImportCandidate[] = [];

    const service = createLecturerImportService({
      importLecturers: async (_actorId, rows) => {
        storedRows = rows;

        return { inserted: rows.length, issues: [] };
      },
      previewLecturers: async () => ({ duplicates: [], failures: [] }),
    });

    const result = await service.importRows(scaffoldAdministrator, [
      { row: 2, nip: "197805122003121002", name: "Ahmad Fauzi", department: "Konservasi Gigi" },
      { row: 3, nip: "1", name: "A", department: " " },
    ]);

    expect(result).toMatchObject({
      ok: true,
      data: {
        inserted: 1,
        failed: 1,
        issues: [
          { row: 3, field: "nip" },
          { row: 3, field: "nama" },
          { row: 3, field: "departemen" },
        ],
      },
    });
    expect(storedRows).toEqual([
      {
        row: 2,
        nip: "197805122003121002",
        name: "Ahmad Fauzi",
        department: "Konservasi Gigi",
      },
    ]);
  });

  it("returns a safe internal error when lecturer storage fails", async () => {
    const service = createLecturerImportService({
      importLecturers: async () => {
        throw new Error("database connection string must not be exposed");
      },
      previewLecturers: async () => ({ duplicates: [], failures: [] }),
    });

    const result = await service.importRows(scaffoldAdministrator, [
      { row: 2, nip: "197805122003121002", name: "Ahmad Fauzi", department: "Konservasi Gigi" },
    ]);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Impor dosen gagal. Tidak ada baris yang disimpan.",
      },
    });
  });
});
