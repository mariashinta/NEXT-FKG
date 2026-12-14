import { randomUUID } from "node:crypto";
import postgres from "postgres";

export type AttendanceLecturerFixture = {
  pjmk: { id: string; nip: string; name: string };
  pengampu: { id: string; nip: string; name: string };
};

export function attendancePdfBuffer(text = "Daftar Hadir Dosen", pages = 1): Buffer {
  const fontId = 3 + pages * 2;
  const pageIds = Array.from({ length: pages }, (_, index) => 3 + index * 2);
  const kids = pageIds.map((id) => `${id} 0 R`).join(" ");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    `2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pages} >>\nendobj\n`,
  ];

  for (let index = 0; index < pages; index += 1) {
    const pageId = 3 + index * 2;
    const contentId = pageId + 1;
    const label = `${text} - halaman ${index + 1}`;
    const stream = `BT /F1 14 Tf 24 60 Td (${label}) Tj ET`;

    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 120] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>\nendobj\n`,
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    );
  }

  objects.push(`${fontId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);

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

  return Buffer.from(pdf, "ascii");
}

export async function createAttendanceLecturerFixture(
  databaseUrl: string,
  administratorId: string,
  classId: string,
): Promise<AttendanceLecturerFixture> {
  const database = postgres(databaseUrl, { max: 1 });
  const suffix = randomUUID().replaceAll("-", "").slice(0, 8);

  const fixture: AttendanceLecturerFixture = {
    pjmk: { id: randomUUID(), nip: `1981${suffix}`, name: `drg. PJMK ${suffix}` },
    pengampu: { id: randomUUID(), nip: `1982${suffix}`, name: `drg. Pengampu ${suffix}` },
  };

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

      for (const lecturer of [fixture.pjmk, fixture.pengampu]) {
        await transaction`
          INSERT INTO academic.dosen (id, nip, nama, departemen, is_active)
          VALUES (${lecturer.id}, ${lecturer.nip}, ${lecturer.name}, 'Konservasi Gigi', true)
        `;
      }

      await transaction`
        INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
        VALUES (${classId}, ${fixture.pjmk.id}, 'pjmk'),
               (${classId}, ${fixture.pjmk.id}, 'pengampu'),
               (${classId}, ${fixture.pengampu.id}, 'pengampu')
      `;
    });
  } finally {
    await database.end();
  }

  return fixture;
}

export async function removeAttendanceLecturerFixture(
  databaseUrl: string,
  administratorId: string,
  classId: string,
  fixture: AttendanceLecturerFixture,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`DELETE FROM academic.kehadiran_dosen WHERE kelas_id = ${classId}`;
      await transaction`DELETE FROM academic.kehadiran_dosen_scan WHERE kelas_id = ${classId}`;
      await transaction`DELETE FROM academic.nilai_status WHERE kelas_id = ${classId}`;
      await transaction`DELETE FROM academic.kelas_dosen WHERE kelas_id = ${classId}`;
      await transaction`
        DELETE FROM academic.dosen
        WHERE id IN (${fixture.pjmk.id}, ${fixture.pengampu.id})
      `;
    });
  } finally {
    await database.end();
  }
}
