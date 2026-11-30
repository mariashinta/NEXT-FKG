import { randomUUID } from "node:crypto";
import postgres from "postgres";

export type CoursePagingFixture = {
  searchCode: string;
  searchName: string;
  savedCourseCode: string;
  savedCourseName: string;
  selectedProgramCode: string;
  selectedProgramId: string;
  suffix: string;
};

export async function createCoursePagingFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
): Promise<CoursePagingFixture> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

  const programs = Array.from({ length: 101 }, (_, index) => ({
    id: randomUUID(),
    kode: `0000-PFE-${suffix}-${String(index + 1).padStart(3, "0")}`,
    nama: `Program Studi Paging ${suffix} ${index + 1}`,
  }));

  const selectedProgram = programs[100];

  if (!selectedProgram) throw new Error("Paging fixture did not create the 101st program.");

  const courses = Array.from({ length: 101 }, (_, index) => ({
    id: randomUUID(),
    kode: index < 100 ? `A-${suffix}-${String(index + 1).padStart(3, "0")}` : `Z-${suffix}`,
    nama: `Mata Kuliah Paging ${suffix} ${index + 1}`,
    program_studi_id: selectedProgram.id,
  }));

  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      SELECT id, kode, nama, 'S2', 30
      FROM jsonb_to_recordset(${database.json(programs)}::jsonb) AS fixture(
        id uuid, kode text, nama text
      )
    `;
    await transaction`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      SELECT id, kode, nama, program_studi_id
      FROM jsonb_to_recordset(${database.json(courses)}::jsonb) AS fixture(
        id uuid, kode text, nama text, program_studi_id uuid
      )
    `;
  });

  return {
    searchCode: courses[100]?.kode ?? `Z-${suffix}`,
    searchName: courses[100]?.nama ?? `Mata Kuliah Paging ${suffix} 101`,
    savedCourseCode: `S-${suffix}-SAVED`,
    savedCourseName: `Mata Kuliah Baru ${suffix}`,
    selectedProgramCode: selectedProgram.kode,
    selectedProgramId: selectedProgram.id,
    suffix,
  };
}

export async function cleanupCoursePagingFixture(
  database: ReturnType<typeof postgres>,
  administratorId: string,
  fixture: CoursePagingFixture,
): Promise<void> {
  await database.begin(async (transaction) => {
    await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
    await transaction`
      DELETE FROM academic.mata_kuliah
      WHERE kode LIKE ${`A-${fixture.suffix}-%`}
        OR kode IN (${fixture.searchCode}, ${fixture.savedCourseCode})
    `;
    await transaction`
      DELETE FROM academic.program_studi
      WHERE kode LIKE ${`0000-PFE-${fixture.suffix}-%`}
    `;
  });
}
