import { describe, expect, it } from "vitest";
import { buildImportReport } from "./import-report";

describe("import report", () => {
  it("sorts issues by source row and counts each failed row once", () => {
    expect(
      buildImportReport(
        3,
        [
          { row: 5, field: "nip", message: "NIP sudah terdaftar." },
          { row: 2, field: "nama", message: "Nama wajib diisi." },
        ],
        [{ row: 5, field: "departemen", message: "Departemen wajib diisi." }],
      ),
    ).toEqual({
      inserted: 3,
      failed: 2,
      issues: [
        { row: 2, field: "nama", message: "Nama wajib diisi." },
        { row: 5, field: "nip", message: "NIP sudah terdaftar." },
        { row: 5, field: "departemen", message: "Departemen wajib diisi." },
      ],
    });
  });
});
