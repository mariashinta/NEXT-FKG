import { randomUUID } from "node:crypto";
import postgres from "postgres";

export type RosterFixture = {
  classId: string;
  className: string;
  programId: string;
  otherProgramId: string;
  currentYear: number;
  otherYear: number;
  existing: { id: string; nim: string; name: string };
  race: { id: string; nim: string; name: string };
  selected: { id: string; nim: string; name: string };
  filtered: { id: string; nim: string; name: string };
  courseId: string;
  otherCourseId: string;
  semesterId: string;
  programCode: string;
  otherProgramCode: string;
};

export function createRosterFixture(): RosterFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const currentYear = new Date().getFullYear();

  return {
    classId: randomUUID(),
    className: `Kelas Uji Roster ${suffix}`,
    programId: randomUUID(),
    otherProgramId: randomUUID(),
    currentYear,
    otherYear: currentYear - 1,
    existing: { id: randomUUID(), nim: `FE03${suffix}00`, name: `Peserta Lama ${suffix}` },
    race: { id: randomUUID(), nim: `FE03${suffix}01`, name: `Peserta Balapan ${suffix}` },
    selected: { id: randomUUID(), nim: `FE03${suffix}02`, name: `Peserta Baru ${suffix}` },
    filtered: { id: randomUUID(), nim: `FE03${suffix}03`, name: `Peserta Filter ${suffix}` },
    courseId: randomUUID(),
    otherCourseId: randomUUID(),
    semesterId: randomUUID(),
    programCode: `E2ER-${suffix}`,
    otherProgramCode: `E2EO-${suffix}`,
  };
}

export async function seedRosterFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: RosterFixture,
): Promise<void> {
  const semesterStart = 1000 + (Number.parseInt(fixture.classId.slice(0, 4), 16) % 8000);

  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES
        (${fixture.programId}, ${fixture.programCode}, ${`Program Roster ${fixture.programCode}`}, 'S2', 30),
        (${fixture.otherProgramId}, ${fixture.otherProgramCode}, ${`Program Roster ${fixture.otherProgramCode}`}, 'S3', 30)
    `;
    await transaction`
      INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
      VALUES (${fixture.semesterId}, ${semesterStart}, ${semesterStart + 1}, 'Ganjil')
    `;
    await transaction`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES
        (${fixture.courseId}, ${`MK-${fixture.programCode}`}, 'Mata Kuliah Roster', ${fixture.programId}),
        (${fixture.otherCourseId}, ${`MK-${fixture.otherProgramCode}`}, 'Mata Kuliah Roster Lain', ${fixture.otherProgramId})
    `;
    await transaction`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES (
        ${fixture.classId}, ${fixture.courseId}, ${fixture.semesterId}, ${fixture.programId},
        ${fixture.currentYear}, ${fixture.className}
      )
    `;
    await transaction`
      INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id)
      VALUES
        (${fixture.existing.id}, ${fixture.existing.nim}, ${fixture.existing.name}, ${fixture.currentYear}, ${fixture.programId}),
        (${fixture.race.id}, ${fixture.race.nim}, ${fixture.race.name}, ${fixture.currentYear}, ${fixture.programId}),
        (${fixture.selected.id}, ${fixture.selected.nim}, ${fixture.selected.name}, ${fixture.currentYear}, ${fixture.programId}),
        (${fixture.filtered.id}, ${fixture.filtered.nim}, ${fixture.filtered.name}, ${fixture.otherYear}, ${fixture.otherProgramId})
    `;
    await transaction`
      INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id)
      VALUES (${fixture.classId}, ${fixture.existing.id})
    `;
  });
}

export async function cleanupRosterFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: RosterFixture,
): Promise<void> {
  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
    await transaction`DELETE FROM academic.mata_kuliah WHERE id IN (${fixture.courseId}, ${fixture.otherCourseId})`;
    await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
    await transaction`
      DELETE FROM academic.mahasiswa
      WHERE id IN (${fixture.existing.id}, ${fixture.race.id}, ${fixture.selected.id}, ${fixture.filtered.id})
    `;
    await transaction`
      DELETE FROM academic.program_studi WHERE id IN (${fixture.programId}, ${fixture.otherProgramId})
    `;
  });
}
