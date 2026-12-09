import { mkdir } from "node:fs/promises";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { expect, type Page } from "@playwright/test";
import postgres from "postgres";
import { createTestS3Client, type ArchiveTestEnvironment } from "./class-archive-storage-helpers";

const VALID_PNG_16X16_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGPgL8sjCTGMahjVMHw1AADRzfMB5Ye3vAAAAABJRU5ErkJggg==";

const VALID_JPEG_16X16_BASE64 =
  "/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAEKADAAQAAAABAAAAEAAAAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgAEAAQAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMAAgICAgICAwICAwUDAwMFBgUFBQUGCAYGBgYGCAoICAgICAgKCgoKCgoKCgwMDAwMDA4ODg4ODw8PDw8PDw8PD//bAEMBAgICBAQEBwQEBxALCQsQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEP/dAAQAAf/aAAwDAQACEQMRAD8A+V6KKK+0P4zP/9k=";

export const REAL_PNG_BYTES = Uint8Array.from(Buffer.from(VALID_PNG_16X16_BASE64, "base64"));
export const REAL_JPEG_BYTES = Uint8Array.from(Buffer.from(VALID_JPEG_16X16_BASE64, "base64"));
export const REAL_DHK_V1_PDF_BYTES = createMinimalValidPdfBytes("DHK Arsip Versi 1");

export function createMinimalValidPdfBytes(label: string): Uint8Array {
  const safeLabel = label.replace(/[^A-Za-z0-9 _.-]/g, " ");
  const stream = `BT /F1 14 Tf 24 60 Td (${safeLabel}) Tj ET`;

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

export async function captureArchivePreviewDeleteState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S4-04-${name}.png`, fullPage: true });
}

export async function readClassLastChangedAtInDb(
  environment: ArchiveTestEnvironment,
  classId: string,
): Promise<Date> {
  const migrationDb = postgres(environment.DATABASE_MIGRATION_URL, { max: 1 });

  try {
    const [row] = await migrationDb<{ last_changed_at: Date }[]>`
      SELECT last_changed_at
      FROM academic.arsip_ringkasan_kelas
      WHERE kelas_id = ${classId}
    `;

    if (!row?.last_changed_at) {
      throw new Error(`Expected arsip_ringkasan_kelas row for class ${classId}.`);
    }

    return row.last_changed_at;
  } finally {
    await migrationDb.end({ timeout: 5 });
  }
}

export async function verifySeaweedFsObjectDeleted(
  environment: ArchiveTestEnvironment,
  objectKey: string,
): Promise<void> {
  const client = createTestS3Client(environment);

  try {
    let missing = false;

    try {
      await client.send(new GetObjectCommand({ Bucket: environment.S3_BUCKET, Key: objectKey }), {
        abortSignal: AbortSignal.timeout(5_000),
      });
    } catch {
      missing = true;
    }

    expect(missing).toBe(true);
  } finally {
    client.destroy();
  }
}
