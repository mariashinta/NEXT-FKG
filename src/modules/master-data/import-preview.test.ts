import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { buildImportPreview } from "./import-preview";
import { importPreviewSchema } from "./import-contract";

const previewResponseSchema = z.object({ data: importPreviewSchema });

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

  it("AC-UI-001.07 keeps both api-spec 3.15 examples valid for the client schema", async () => {
    const spec = await readFile(resolve(process.cwd(), "docs/api-specs/03-master-data.md"), "utf8");
    const start = spec.indexOf("## 3.15 previewMasterRows");
    const nextHeading = spec.indexOf("\n## ", start + 1);
    const section = spec.slice(start, nextHeading === -1 ? undefined : nextHeading);
    const examples = [...section.matchAll(/```json\n([\s\S]*?)```/g)].map((match) => match[1]);

    expect(examples.length).toBeGreaterThanOrEqual(2);

    for (const example of examples) {
      expect(previewResponseSchema.safeParse(JSON.parse(example ?? "")).success).toBe(true);
    }
  });
});
