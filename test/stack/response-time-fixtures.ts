import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { DatabaseTransaction } from "@/server/db/database";
import { withIdentityRlsContext } from "@/server/db/identity-context";

const programCount = 10;
const semesterCount = 6;
const courseCount = 10;
const lecturerCount = 20;
const studentCount = 200;
const classCount = 20;
const studentsPerClass = 10;

export type ResponseTimeFixture = {
  programIds: string[];
  semesterIds: string[];
  activeSemesterIds: string[];
  courseIds: string[];
  lecturerIds: string[];
  studentIds: string[];
  classIds: string[];
  primaryClassId: string;
  primaryProgramId: string;
};

function createIds(count: number): string[] {
  return Array.from({ length: count }, () => randomUUID());
}

function requireAt<Value>(values: Value[], index: number, label: string): Value {
  const value = values[index];

  if (value === undefined) throw new Error(`${label} is missing at index ${index}.`);

  return value;
}

function idList(ids: string[]) {
  return sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
}

async function findUnusedStartYear(administratorId: string): Promise<number> {
  return withIdentityRlsContext(administratorId, async (transaction) => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const year =
        1900 + (Number.parseInt(randomUUID().replaceAll("-", "").slice(0, 8), 16) % 8000);

      const [existing] = await transaction.execute<{ id: string }>(
        sql`SELECT id FROM academic.tahun_ajaran WHERE tahun_mulai = ${year} LIMIT 1`,
      );

      if (!existing) return year;
    }

    throw new Error("Could not find an unused start year for the response-time fixture.");
  });
}

async function insertPrograms(
  transaction: DatabaseTransaction,
  fixture: ResponseTimeFixture,
  suffix: string,
): Promise<void> {
  for (const [index, programId] of fixture.programIds.entries()) {
    const level = index % 3 === 0 ? "PPDGS" : index % 2 === 0 ? "S3" : "S2";

    await transaction.execute(sql`
      INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
      VALUES (
        ${programId}, ${`PERF-${suffix}-${index}`}, ${`Program Performa ${index}`}, ${level}, 30
      )
    `);
  }
}

async function insertSemesters(
  transaction: DatabaseTransaction,
  fixture: ResponseTimeFixture,
  startYear: number,
): Promise<void> {
  for (const [index, semesterId] of fixture.semesterIds.entries()) {
    const term = index % 2 === 0 ? "Ganjil" : "Genap";
    const isActive = fixture.activeSemesterIds.includes(semesterId);

    await transaction.execute(sql`
      INSERT INTO academic.tahun_ajaran (
        id, tahun_mulai, tahun_selesai, semester, is_active
      ) VALUES (
        ${semesterId}, ${startYear + index}, ${startYear + index + 1}, ${term}, ${isActive}
      )
    `);
  }
}

async function insertCourses(
  transaction: DatabaseTransaction,
  fixture: ResponseTimeFixture,
  suffix: string,
): Promise<void> {
  for (const [index, courseId] of fixture.courseIds.entries()) {
    const programId = requireAt(fixture.programIds, index, "Program");

    await transaction.execute(sql`
      INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
      VALUES (${courseId}, ${`MK-${suffix}-${index}`}, ${`Mata Kuliah Performa ${index}`}, ${programId})
    `);
  }
}

async function insertLecturers(
  transaction: DatabaseTransaction,
  fixture: ResponseTimeFixture,
  suffix: string,
): Promise<void> {
  for (const [index, lecturerId] of fixture.lecturerIds.entries()) {
    await transaction.execute(sql`
      INSERT INTO academic.dosen (id, nip, nama, departemen, is_active)
      VALUES (
        ${lecturerId}, ${`D${suffix}${String(index).padStart(2, "0")}`},
        ${`Dosen Performa ${index}`}, ${`Departemen ${index % 5}`}, true
      )
    `);
  }
}

async function insertStudents(
  transaction: DatabaseTransaction,
  fixture: ResponseTimeFixture,
  suffix: string,
  startYear: number,
): Promise<void> {
  for (const [index, studentId] of fixture.studentIds.entries()) {
    const programId = requireAt(fixture.programIds, index % programCount, "Program");

    await transaction.execute(sql`
      INSERT INTO academic.mahasiswa (id, nim, nama, angkatan, program_studi_id, status)
      VALUES (
        ${studentId}, ${`M${suffix}${String(index).padStart(3, "0")}`},
        ${`Mahasiswa Performa ${index}`}, ${startYear}, ${programId}, 'aktif'
      )
    `);
  }
}

async function insertClassMembers(
  transaction: DatabaseTransaction,
  fixture: ResponseTimeFixture,
  classId: string,
  index: number,
): Promise<string[]> {
  const classStudentIds = fixture.studentIds.slice(
    index * studentsPerClass,
    (index + 1) * studentsPerClass,
  );

  for (const studentId of classStudentIds) {
    await transaction.execute(sql`
      INSERT INTO academic.kelas_mahasiswa (kelas_id, mahasiswa_id, is_active)
      VALUES (${classId}, ${studentId}, true)
    `);
  }

  const pjmkId = requireAt(fixture.lecturerIds, index % lecturerCount, "PJMK lecturer");

  const pengampuId = requireAt(
    fixture.lecturerIds,
    (index + 1) % lecturerCount,
    "Pengampu lecturer",
  );

  await transaction.execute(sql`
    INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
    VALUES (${classId}, ${pjmkId}, 'pjmk')
  `);

  if (pengampuId !== pjmkId) {
    await transaction.execute(sql`
      INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran)
      VALUES (${classId}, ${pengampuId}, 'pengampu')
    `);
  }

  return classStudentIds;
}

async function insertPrimaryGrades(
  transaction: DatabaseTransaction,
  administratorId: string,
  classId: string,
  studentIds: string[],
): Promise<void> {
  for (const studentId of studentIds) {
    await transaction.execute(sql`
      INSERT INTO academic.nilai (
        kelas_id, mahasiswa_id, metode_input, nilai_angka, nilai_huruf, input_by, revision
      ) VALUES (
        ${classId}, ${studentId}, 'angka'::academic.metode_nilai, 85,
        'A'::academic.nilai_huruf, ${administratorId}, 1
      )
    `);
  }
}

async function insertClasses(
  transaction: DatabaseTransaction,
  fixture: ResponseTimeFixture,
  administratorId: string,
  suffix: string,
  startYear: number,
): Promise<void> {
  for (const [index, classId] of fixture.classIds.entries()) {
    const programId = requireAt(fixture.programIds, index % programCount, "Program");
    const courseId = requireAt(fixture.courseIds, index % courseCount, "Course");

    const semesterId = requireAt(
      fixture.activeSemesterIds,
      index % fixture.activeSemesterIds.length,
      "Active semester",
    );

    await transaction.execute(sql`
      INSERT INTO academic.kelas (
        id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
      ) VALUES (
        ${classId}, ${courseId}, ${semesterId}, ${programId}, ${startYear},
        ${`Kelas Performa ${suffix} ${index}`}
      )
    `);

    const classStudentIds = await insertClassMembers(transaction, fixture, classId, index);

    if (index === 0) {
      await insertPrimaryGrades(transaction, administratorId, classId, classStudentIds);
    }
  }
}

export async function createResponseTimeFixture(
  administratorId: string,
): Promise<ResponseTimeFixture> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const startYear = await findUnusedStartYear(administratorId);
  const programIds = createIds(programCount);
  const semesterIds = createIds(semesterCount);
  const classIds = createIds(classCount);
  const primaryProgramId = requireAt(programIds, 0, "Primary program");
  const primaryClassId = requireAt(classIds, 0, "Primary class");

  const fixture: ResponseTimeFixture = {
    programIds,
    semesterIds,
    activeSemesterIds: [
      requireAt(semesterIds, 0, "Semester"),
      requireAt(semesterIds, 1, "Semester"),
    ],
    courseIds: createIds(courseCount),
    lecturerIds: createIds(lecturerCount),
    studentIds: createIds(studentCount),
    classIds,
    primaryClassId,
    primaryProgramId,
  };

  await withIdentityRlsContext(administratorId, async (transaction) => {
    await insertPrograms(transaction, fixture, suffix);
    await insertSemesters(transaction, fixture, startYear);
    await insertCourses(transaction, fixture, suffix);
    await insertLecturers(transaction, fixture, suffix);
    await insertStudents(transaction, fixture, suffix, startYear);
    await insertClasses(transaction, fixture, administratorId, suffix, startYear);
  });

  return fixture;
}

export async function removeResponseTimeFixture(
  administratorId: string,
  fixture: ResponseTimeFixture,
): Promise<void> {
  await withIdentityRlsContext(administratorId, async (transaction) => {
    await transaction.execute(
      sql`DELETE FROM academic.nilai WHERE kelas_id IN (${idList(fixture.classIds)})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.kelas_mahasiswa WHERE kelas_id IN (${idList(fixture.classIds)})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.kelas_dosen WHERE kelas_id IN (${idList(fixture.classIds)})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.kelas WHERE id IN (${idList(fixture.classIds)})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.mahasiswa WHERE id IN (${idList(fixture.studentIds)})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.dosen WHERE id IN (${idList(fixture.lecturerIds)})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.mata_kuliah WHERE id IN (${idList(fixture.courseIds)})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.tahun_ajaran WHERE id IN (${idList(fixture.semesterIds)})`,
    );
    await transaction.execute(
      sql`DELETE FROM academic.program_studi WHERE id IN (${idList(fixture.programIds)})`,
    );
  });
}
