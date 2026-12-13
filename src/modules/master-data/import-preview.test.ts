import { describe, expect, it } from "vitest";
import { buildImportPreview } from "./import-preview";

describe("import preview", () => {
  it("AC-UI-001.07 marks each source row as valid, skipped, or failed with its reasons", () => {
    const preview = buildImportPreview(
      [
        { row: 2, identifier: "042111001", name: "Sarah Amanda", department: null },
        { row: 3, identifier: "042111001", name: "Sarah Duplikat", department: null },
        { row: 4, identifier: "", name: "Tanpa NIM", department: null },
      ],
      [{ row: 4, field: "nim", message: "NIM wajib diisi." }],
      [{ row: 3, field: "nim", message: "NIM sudah terdaftar." }],
      [],
    );

    expect(preview).toEqual({
      valid: 1,
      skipped: 1,
      invalid: 1,
      rows: [
        {
          row: 2,
          identifier: "042111001",
          name: "Sarah Amanda",
          department: null,
          outcome: "valid",
          reason: null,
        },
        {
          row: 3,
          identifier: "042111001",
          name: "Sarah Duplikat",
          department: null,
          outcome: "skipped",
          reason: "NIM sudah terdaftar.",
        },
        {
          row: 4,
          identifier: "",
          name: "Tanpa NIM",
          department: null,
          outcome: "failed",
          reason: "NIM wajib diisi.",
        },
      ],
    });
  });

  it("AC-UI-001.07 joins several reasons for one row without repeating them", () => {
    const preview = buildImportPreview(
      [{ row: 2, identifier: "X", name: "Baris", department: null }],
      [
        { row: 2, field: "nim", message: "NIM wajib diisi." },
        { row: 2, field: "nama", message: "Nama wajib diisi." },
        { row: 2, field: "nim", message: "NIM wajib diisi." },
      ],
      [],
      [{ row: 2, field: "kode_prodi", message: "Program studi tidak ditemukan." }],
    );

    expect(preview.rows[0]?.outcome).toBe("failed");
    expect(preview.rows[0]?.reason).toBe(
      "Program studi tidak ditemukan. NIM wajib diisi. Nama wajib diisi.",
    );
  });
});
