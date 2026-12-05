import { randomUUID } from "node:crypto";
import postgres from "postgres";

type FixtureLecturer = {
  id: string;
  nip: string;
  name: string;
  department: string;
  active: boolean;
};

export type ClassLecturerAssignmentsFixture = {
  classId: string;
  className: string;
  programId: string;
  semesterId: string;
  courseId: string;
  lecturers: {
    pjmk: FixtureLecturer;
    replacement: FixtureLecturer;
    pengampuOne: FixtureLecturer;
    pengampuTwo: FixtureLecturer;
    inactive: FixtureLecturer;
  };
};

function createFixture(): ClassLecturerAssignmentsFixture {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const departmentA = `Konservasi ${suffix.slice(0, 5)}`;
  const departmentB = `Ortodonsia ${suffix.slice(5)}`;
  const departmentInactive = `Radiologi ${suffix.slice(0, 5)}`;

  function lecturer(index: number, label: string, department: string, active = true) {
    return {
      id: randomUUID(),
      nip: `E2E${suffix}${index}`,
      name: `Dosen ${label} ${suffix.slice(-4)}`,
      department,
      active,
    };
  }

  return {
    classId: randomUUID(),
    className: `Kelas Penugasan ${suffix}`,
    programId: randomUUID(),
    semesterId: randomUUID(),
    courseId: randomUUID(),
    lecturers: {
      pjmk: lecturer(1, "PJMK", departmentA),
      replacement: lecturer(2, "Pengganti", departmentB),
      pengampuOne: lecturer(3, "Pengampu Satu", departmentB),
      pengampuTwo: lecturer(4, "Pengampu Dua", departmentB),
      inactive: lecturer(5, "Nonaktif", departmentInactive, false),
    },
  };
}

export async function createClassLecturerAssignmentsFixture(
  databaseUrl: string,
  administratorId: string,
): Promise<ClassLecturerAssignmentsFixture> {
  const database = postgres(databaseUrl, { max: 1 });
  const fixture = createFixture();
  let semesterStartYear = 0;

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;

      for (let attempt = 0; attempt < 20; attempt += 1) {
        const candidate = 1900 + (Number.parseInt(randomUUID().slice(0, 8), 16) % 8000);

        const [existing] = await transaction`
          SELECT id FROM academic.tahun_ajaran
          WHERE tahun_mulai = ${candidate} AND tahun_selesai = ${candidate + 1}
            AND semester = 'Ganjil'
          LIMIT 1
        `;

        if (!existing) {
          semesterStartYear = candidate;
          break;
        }
      }

      if (semesterStartYear === 0) {
        throw new Error("Could not find an unused period for the lecturer assignment fixture.");
      }

      const suffix = fixture.className.slice("Kelas Penugasan ".length);
      await transaction`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (${fixture.programId}, ${`E2E-${suffix}`}, ${`Program ${suffix}`}, 'S2', 30)
      `;
      await transaction`
        INSERT INTO academic.tahun_ajaran (
          id, tahun_mulai, tahun_selesai, semester, is_active
        ) VALUES (
          ${fixture.semesterId}, ${semesterStartYear}, ${semesterStartYear + 1}, 'Ganjil', false
        )
      `;
      await transaction`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (
          ${fixture.courseId}, ${`MK-${suffix}`}, ${`Mata Kuliah ${suffix}`}, ${fixture.programId}
        )
      `;
      await transaction`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id,
          tahun_angkatan, nama_kelas
        ) VALUES (
          ${fixture.classId}, ${fixture.courseId}, ${fixture.semesterId}, ${fixture.programId},
          2026, ${fixture.className}
        )
      `;

      for (const lecturer of Object.values(fixture.lecturers)) {
        await transaction`
          INSERT INTO academic.dosen (id, nip, nama, departemen, is_active)
          VALUES (
            ${lecturer.id}, ${lecturer.nip}, ${lecturer.name},
            ${lecturer.department}, ${lecturer.active}
          )
        `;
      }
    });

    return fixture;
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function setFixtureLecturerActive(
  databaseUrl: string,
  administratorId: string,
  lecturerId: string,
  active: boolean,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`
        UPDATE academic.dosen SET is_active = ${active} WHERE id = ${lecturerId}
      `;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}

export async function cleanupClassLecturerAssignmentsFixture(
  databaseUrl: string,
  administratorId: string,
  fixture: ClassLecturerAssignmentsFixture,
): Promise<void> {
  const database = postgres(databaseUrl, { max: 1 });
  const lecturerIds = Object.values(fixture.lecturers).map(({ id }) => id);

  try {
    await database.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${administratorId}, true)`;
      await transaction`DELETE FROM academic.kelas_dosen WHERE kelas_id = ${fixture.classId}`;
      await transaction`DELETE FROM academic.kelas WHERE id = ${fixture.classId}`;
      await transaction`DELETE FROM academic.mata_kuliah WHERE id = ${fixture.courseId}`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ${fixture.semesterId}`;
      await transaction`DELETE FROM academic.dosen WHERE id = ANY(${lecturerIds}::uuid[])`;
      await transaction`DELETE FROM academic.program_studi WHERE id = ${fixture.programId}`;
    });
  } finally {
    await database.end({ timeout: 5 });
  }
}
