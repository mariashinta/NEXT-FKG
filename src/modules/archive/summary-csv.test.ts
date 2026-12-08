import { describe, expect, it } from "vitest";
import { MemoryIdentityRepository, createIdentityService } from "@/modules/identity";
import { MemoryArchiveRepository, createArchiveSummaryService } from "./index";
import { courseAlpha, programS2, semester2027Ganjil } from "./summary-test-fixtures";

const actorResult = await createIdentityService(
  new MemoryIdentityRepository(),
).requireAdministrator();

if (!actorResult.ok) {
  throw new Error("Scaffold identity fixture must be available.");
}

const actor = actorResult.data;

async function exportCsvRows(classes: { id: string; name: string; programName: string }[]) {
  const service = createArchiveSummaryService(
    new MemoryArchiveRepository({
      classes: classes.map((item) => ({
        id: item.id,
        name: item.name,
        semester: semester2027Ganjil,
        program: { ...programS2, name: item.programName },
        course: courseAlpha,
      })),
    }),
  );

  const result = await service.exportArchiveSummary(actor, {});

  expect(result.ok).toBe(true);

  if (!result.ok) {
    throw new Error("Expected CSV download result.");
  }

  return new TextDecoder("utf-8", { ignoreBOM: true }).decode(result.data.bytes);
}

describe("archive summary CSV escaping and SEC-12 formula protection", () => {
  it("AC-AR-005.04 escapes commas, quotes, and newlines per CSV rules", async () => {
    const csv = await exportCsvRows([
      {
        id: "40000000-0000-4000-8000-000000000301",
        name: 'S2 - "IKG", 2027\nReguler',
        programName: "Ilmu Kedokteran Gigi, S2",
      },
    ]);

    expect(csv).toBe(
      [
        "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
        'Ganjil 2027/2028,"Ilmu Kedokteran Gigi, S2","S2 - ""IKG"", 2027\nReguler",Menunggu,Menunggu,0%',
        "",
      ].join("\n"),
    );
  });

  it("AC-AR-005.04 guards formula-like values including leading whitespace and control characters", async () => {
    const cases = [
      {
        id: "40000000-0000-4000-8000-000000000311",
        programName: '=HYPERLINK("https://example.invalid", "A")',
        className: "+SUM(1,2)",
        expectedProgram: '"\'=HYPERLINK(""https://example.invalid"", ""A"")"',
        expectedClass: '"\'+SUM(1,2)"',
      },
      {
        id: "40000000-0000-4000-8000-000000000312",
        programName: "-1+1",
        className: "@SUM(A1:A2)",
        expectedProgram: "'-1+1",
        expectedClass: "'@SUM(A1:A2)",
      },
      {
        id: "40000000-0000-4000-8000-000000000313",
        programName: "  =1+1",
        className: "\t=CMD('calc')",
        expectedProgram: "'  =1+1",
        expectedClass: "'\t=CMD('calc')",
      },
      {
        id: "40000000-0000-4000-8000-000000000314",
        programName: "\r=1+1",
        className: "\n+2+2",
        expectedProgram: '"\'\r=1+1"',
        expectedClass: '"\'\n+2+2"',
      },
      {
        id: "40000000-0000-4000-8000-000000000315",
        programName: "\u0000=1+1",
        className: "\u00a0-2+2",
        expectedProgram: "'\u0000=1+1",
        expectedClass: "'\u00a0-2+2",
      },
    ];

    for (const item of cases) {
      const csv = await exportCsvRows([
        {
          id: item.id,
          name: item.className,
          programName: item.programName,
        },
      ]);

      expect(csv).toBe(
        [
          "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan",
          `Ganjil 2027/2028,${item.expectedProgram},${item.expectedClass},Menunggu,Menunggu,0%`,
          "",
        ].join("\n"),
      );
    }
  });
});
