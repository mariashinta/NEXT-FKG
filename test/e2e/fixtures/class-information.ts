import { randomUUID } from "node:crypto";
import postgres from "postgres";

export type ClassInformationFixture = {
  programId: string;
  programCode: string;
  programName: string;
  otherProgramId: string;
  otherCourseCode: string;
  semesterStartYear: number;
  priorActiveSemesterIds: string[];
};

export async function createClassInformationFixture(
  databaseUrl: string,
  administratorId: string,
): Promise<ClassInformationFixture> {
  const database = postgres(databaseUrl, { max: 1 });
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

  const fixture: ClassInformationFixture = {
    programId: randomUUID(),
    programCode: `S2-${suffix}`,
    programName: `Program Studi FE ${suffix}`,
    otherProgramId: randomUUID(),
    otherCourseCode: `OTHER-${suffix}`,
    semesterStartYear: 0,
    priorActiveSemesterIds: [],
  };

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

      const priorActive = await transaction<{ id: string }[]>`
        SELECT id FROM academic.tahun_ajaran WHERE is_active = true
      `;

      fixture.priorActiveSemesterIds = priorActive.map(({ id }) => id);

      for (let attempt = 0; attempt < 20; attempt += 1) {
        const year =
          1900 + (Number.parseInt(randomUUID().replaceAll("-", "").slice(0, 8), 16) % 8000);

        const [existing] = await transaction`
          SELECT id FROM academic.tahun_ajaran WHERE tahun_mulai = ${year} LIMIT 1
        `;

        if (!existing) {
          fixture.semesterStartYear = year;
          break;
        }
      }

      if (fixture.semesterStartYear === 0) {
        throw new Error("Could not find an unused year for the class information fixture.");
      }

      await transaction`UPDATE academic.tahun_ajaran SET is_active = false WHERE is_active = true`;
      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (${fixture.programId}, ${fixture.programCode}, ${fixture.programName}, 'S2', 30)
      `;
      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (
          ${fixture.otherProgramId}, ${`S3-${suffix}`}, ${`Program Studi Lain ${suffix}`}, 'S3', 20
        )
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (kode, nama, program_studi_id)
        VALUES (${fixture.otherCourseCode}, 'Mata Kuliah Program Lain', ${fixture.otherProgramId})
      `;
      await transaction`
        INSERT INTO academic.tahun_ajaran (
          tahun_mulai, tahun_selesai, semester, is_active
        ) VALUES
          (${fixture.semesterStartYear}, ${fixture.semesterStartYear + 1}, 'Ganjil', false),
          (${fixture.semesterStartYear}, ${fixture.semesterStartYear + 1}, 'Genap', false)
      `;
    });

    return fixture;
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function cleanupClassInformationFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: ClassInformationFixture,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        DELETE FROM academic.kelas
        WHERE program_studi_id IN (${fixture.programId}, ${fixture.otherProgramId})
      `;
      await transaction`
        DELETE FROM academic.mata_kuliah
        WHERE program_studi_id IN (${fixture.programId}, ${fixture.otherProgramId})
      `;
      await transaction`
        DELETE FROM academic.tahun_ajaran WHERE tahun_mulai = ${fixture.semesterStartYear}
      `;
      await transaction`
        DELETE FROM academic.program_studi
        WHERE id IN (${fixture.programId}, ${fixture.otherProgramId})
      `;

      for (const semesterId of fixture.priorActiveSemesterIds) {
        await transaction`
          UPDATE academic.tahun_ajaran SET is_active = true WHERE id = ${semesterId}
        `;
      }
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}
