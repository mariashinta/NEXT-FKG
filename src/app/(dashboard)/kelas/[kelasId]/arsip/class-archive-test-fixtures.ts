import type { ArchiveEntry, ArchiveKind, ArchiveMutation, UUID } from "@/modules/archive";
import { classContextMock } from "@/modules/classes";
import type { ClassContext } from "@/modules/classes";
import { failure, success } from "@/modules/shared";
import type { Result } from "@/modules/shared";

export const primaryArchiveClass: ClassContext = classContextMock;

export const otherArchiveClassId = "22222222-2222-4222-8222-222222222222";

export const validPdfBytes = new TextEncoder().encode("%PDF-1.7 arsip kelas payload");

export function createMinimalTestPdfBytes(text = "DHK Arsip Versi 1"): Uint8Array {
  const stream = `BT /F1 14 Tf 24 60 Td (${text}) Tj ET`;

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 120] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (const objectText of objects) {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += objectText;
  }

  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;

  for (let index = 1; index < offsets.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new TextEncoder().encode(pdf);
}

export function stubArchivePdfCanvasContext(
  spyOnGetContext: (implementation: typeof HTMLCanvasElement.prototype.getContext) => void,
): string[] {
  const calls: string[] = [];
  const noop = () => {};

  const createStub = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => {
    const members = new Map<string | symbol, unknown>([
      ["canvas", canvas],
      ["fillStyle", "#000000"],
      ["strokeStyle", "#000000"],
      ["font", "10px sans-serif"],
      ["globalAlpha", 1],
      ["globalCompositeOperation", "source-over"],
      ["save", () => calls.push("save")],
      ["restore", () => calls.push("restore")],
      ["fillRect", (...args: number[]) => calls.push(`fillRect:${args.join(",")}`)],
      ["fillText", (text: string) => calls.push(`fillText:${text}`)],
      ["measureText", (text: string) => ({ width: text.length * 7 })],
      [
        "createImageData",
        (width: number, height: number) => ({
          width,
          height,
          colorSpace: "srgb",
          data: new Uint8ClampedArray(width * height * 4),
        }),
      ],
      [
        "getImageData",
        (_x: number, _y: number, width: number, height: number) => ({
          width,
          height,
          colorSpace: "srgb",
          data: new Uint8ClampedArray(width * height * 4),
        }),
      ],
      ["getTransform", () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 })],
      ["getLineDash", () => []],
      ["createPattern", () => null],
    ]);

    const base: Partial<CanvasRenderingContext2D> = { canvas };

    const proxy = new Proxy(base, {
      get(_target, property) {
        return members.has(property) ? members.get(property) : noop;
      },
    });

    // SAFETY: Proxy supplies the CanvasRenderingContext2D surface required by PDF.js in jsdom tests.
    return proxy as CanvasRenderingContext2D;
  };

  // SAFETY: Test helper intercepts 2D context acquisition on jsdom HTMLCanvasElement instances.
  const implementation = function (this: HTMLCanvasElement, contextId: string) {
    return contextId === "2d" ? createStub(this) : null;
  } as typeof HTMLCanvasElement.prototype.getContext;

  spyOnGetContext(implementation);

  return calls;
}

export const validPngBytes = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01,
]);

export const validJpegBytes = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

export function createArchiveEntryFixture(
  overrides: Partial<ArchiveEntry> & { id: UUID; kind: ArchiveKind },
): ArchiveEntry {
  return {
    classId: primaryArchiveClass.id,
    fileName: overrides.kind === "dhk" ? "DHK_Kelas.pdf" : "DHUN_Kelas.png",
    fileSize: overrides.kind === "dhk" ? 145_200 : 88_400,
    fileType: overrides.kind === "dhk" ? "application/pdf" : "image/png",
    uploadedBy: "7bdb128f-aa35-4c27-91c1-b42fb0a3a83d",
    createdAt: "2026-12-01T08:00:00.000Z",
    ...overrides,
  };
}

export const completedArchiveContractResult = (archiveId: UUID): Result<ArchiveMutation> =>
  success({ status: "completed", archiveId });

export const pendingArchiveContractResult = (requestId: UUID): Result<ArchiveMutation> =>
  success({ status: "pending", requestId });

export const failedArchiveContractResult = (
  code = "STORAGE_UNAVAILABLE",
  message = "Penyimpanan arsip gagal. Mulai unggahan baru jika ingin mencoba lagi.",
): Result<ArchiveMutation> => success({ status: "failed", code, message });

export const rejectedArchiveContractResult = (
  code = "DEPENDENCY_UNAVAILABLE",
  message = "Arsip belum dapat dimuat. Coba lagi.",
): Result<ArchiveMutation> => failure(code, message);

export const mixedClassArchiveEntries: ArchiveEntry[] = [
  createArchiveEntryFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    kind: "dhk",
    fileName: "DHK_Pertama.pdf",
    createdAt: "2026-12-01T08:00:00.000Z",
  }),
  createArchiveEntryFixture({
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
    classId: otherArchiveClassId,
    kind: "dhk",
    fileName: "DHK_Kelas_Lain.pdf",
    createdAt: "2026-12-05T12:00:00.000Z",
  }),
  createArchiveEntryFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
    kind: "dhun",
    fileName: "DHUN_Revisi_A.jpg",
    fileType: "image/jpeg",
    createdAt: "2026-12-04T11:00:00.000Z",
  }),
  createArchiveEntryFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
    kind: "dhun",
    fileName: "DHUN_Pertama.png",
    createdAt: "2026-12-02T09:00:00.000Z",
  }),
  createArchiveEntryFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
    kind: "dhk",
    fileName: "DHK_Revisi.pdf",
    createdAt: "2026-12-03T10:00:00.000Z",
  }),
  createArchiveEntryFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5",
    kind: "dhun",
    fileName: "DHUN_Revisi_B.jpg",
    fileType: "image/jpeg",
    createdAt: "2026-12-04T11:00:00.000Z",
  }),
];
