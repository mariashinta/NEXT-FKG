import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { MemoryArchiveRepository } from "./memory-repository";
import { archiveViewFiltersSchema } from "./schemas";
import { createArchiveSummaryService } from "./summary-service";
import type { ArchiveSummaryRow } from "./types";
import { filterArchiveSummaryRows } from "./summary-view";
import {
  courseAlpha,
  courseBeta,
  programPpdgs,
  programS2,
  semester2026Genap,
  semester2027Ganjil,
  semester2027Genap,
} from "./summary-test-fixtures";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;

const rows: ArchiveSummaryRow[] = [
  {
    classId: "40000000-0000-4000-8000-000000000501",
    className: "PPDGS - KONS - 2027",
    semester: semester2027Ganjil,
    program: programPpdgs,
    course: courseBeta,
    dhk: "sudah_unggah",
    dhun: "sudah_unggah",
    completedKinds: 2,
    lastChangedAt: "2026-12-09T04:30:00Z",
  },
  {
    classId: "40000000-0000-4000-8000-000000000502",
    className: "S2 - MIKG - 2027",
    semester: semester2027Genap,
    program: programS2,
    course: courseAlpha,
    dhk: "menunggu",
    dhun: "sudah_unggah",
    completedKinds: 1,
    lastChangedAt: "2026-12-08T10:15:00Z",
  },
  {
    classId: "40000000-0000-4000-8000-000000000503",
    className: "S2 - MIKG - 2026",
    semester: semester2026Genap,
    program: programS2,
    course: courseAlpha,
    dhk: "menunggu",
    dhun: "menunggu",
    completedKinds: 0,
    lastChangedAt: null,
  },
];

describe("archive summary view filters", () => {
  it("AC-UI-001.11 filters by class or course search and by archive status", () => {
    expect(
      filterArchiveSummaryRows(rows, { search: "metodologi" }).map((r) => r.className),
    ).toEqual(["S2 - MIKG - 2027", "S2 - MIKG - 2026"]);
    expect(filterArchiveSummaryRows(rows, { search: "KONS701" }).map((r) => r.className)).toEqual([
      "PPDGS - KONS - 2027",
    ]);
    expect(filterArchiveSummaryRows(rows, { search: "2026" }).map((r) => r.className)).toEqual([
      "S2 - MIKG - 2026",
    ]);
    expect(filterArchiveSummaryRows(rows, { status: "complete" }).map((r) => r.className)).toEqual([
      "PPDGS - KONS - 2027",
    ]);
    expect(
      filterArchiveSummaryRows(rows, { status: "incomplete" }).map((r) => r.className),
    ).toEqual(["S2 - MIKG - 2027", "S2 - MIKG - 2026"]);
    expect(filterArchiveSummaryRows(rows, { status: "uploaded" }).map((r) => r.className)).toEqual([
      "PPDGS - KONS - 2027",
      "S2 - MIKG - 2027",
    ]);
    expect(
      filterArchiveSummaryRows(rows, { status: "dhk-uploaded" }).map((r) => r.className),
    ).toEqual(["PPDGS - KONS - 2027"]);
    expect(
      filterArchiveSummaryRows(rows, { status: "dhk-pending" }).map((r) => r.className),
    ).toEqual(["S2 - MIKG - 2027", "S2 - MIKG - 2026"]);
    expect(
      filterArchiveSummaryRows(rows, { status: "dhun-uploaded" }).map((r) => r.className),
    ).toEqual(["PPDGS - KONS - 2027", "S2 - MIKG - 2027"]);
    expect(
      filterArchiveSummaryRows(rows, { status: "dhun-pending" }).map((r) => r.className),
    ).toEqual(["S2 - MIKG - 2026"]);
    expect(filterArchiveSummaryRows(rows, {})).toEqual(rows);
  });

  it("AC-UI-001.11 applies search and status view filters on CSV export and rejects invalid status", async () => {
    const repository = new MemoryArchiveRepository({
      classes: rows.map((row) => ({
        id: row.classId,
        name: row.className,
        semester: row.semester,
        program: row.program,
        course: row.course,
      })),
      entries: [
        {
          id: "50000000-0000-4000-8000-000000000501",
          classId: rows[0].classId,
          kind: "dhk",
          fileName: "DHK_1.pdf",
          fileSize: 1024,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-09T04:00:00.000Z",
          objectKey: `archive/${rows[0].classId}/op-1`,
        },
        {
          id: "50000000-0000-4000-8000-000000000502",
          classId: rows[0].classId,
          kind: "dhun",
          fileName: "DHUN_1.pdf",
          fileSize: 1024,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-09T04:30:00.000Z",
          objectKey: `archive/${rows[0].classId}/op-2`,
        },
        {
          id: "50000000-0000-4000-8000-000000000503",
          classId: rows[1].classId,
          kind: "dhun",
          fileName: "DHUN_2.pdf",
          fileSize: 1024,
          fileType: "application/pdf",
          uploadedBy: actor.id,
          createdAt: "2026-12-08T10:15:00.000Z",
          objectKey: `archive/${rows[1].classId}/op-3`,
        },
      ],
    });

    const service = createArchiveSummaryService(repository);

    const filtered = await service.exportArchiveSummary(
      actor,
      {},
      { search: "metodologi", status: "uploaded" },
    );

    expect(filtered.ok).toBe(true);

    if (!filtered.ok) throw new Error("Expected filtered CSV export to succeed.");

    expect(new TextDecoder("utf-8", { ignoreBOM: true }).decode(filtered.data.bytes)).toBe(
      [
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
        "Genap 2027/2028,Magister Ilmu Kedokteran Gigi,S2 - MIKG - 2027,Menunggu,Sudah Unggah,50%",
        "",
      ].join("\n"),
    );

    const invalidView = archiveViewFiltersSchema.safeParse({ status: "unknown" });

    expect(invalidView.success).toBe(false);
  });
});
