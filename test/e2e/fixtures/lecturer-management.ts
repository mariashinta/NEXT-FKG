import { randomUUID } from "node:crypto";
import postgres from "postgres";

export type LecturerAssignmentReference = {
  classId: string;
  courseId: string;
  lecturerId: string;
  programId: string;
  semesterId: string;
};

export async function createLecturerOverflowFixture(
  databaseUrl: string,
  userId: string,
  department: string,
): Promise<{ nips: string[]; departmentCountBefore: number }> {
  const client = postgres(databaseUrl, { max: 1 });
  const prefix = "ZZZZ" + randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
  const nips = Array.from({ length: 101 }, (_, index) => prefix + String(index).padStart(3, "0"));

  try {
    return await client.begin(async (transaction) => {
      await transaction.unsafe("SELECT set_config('app.user_id', $1, true)", [userId]);

      const [summary] = await transaction.unsafe<{ department_count: number }[]>(
        "SELECT count(DISTINCT departemen)::int AS department_count FROM academic.dosen",
      );

      if (!summary) throw new Error("Could not read the lecturer department count.");

      await transaction.unsafe(
        "INSERT INTO academic.dosen (nip, nama, departemen) SELECT nip, 'Dosen ' || nip, CASE WHEN nip = $3 THEN $2 ELSE $4 END FROM unnest($1::text[]) AS lecturers(nip)",
        [nips, department, nips[100], department + " Sebelumnya"],
      );

      return { nips, departmentCountBefore: summary.department_count };
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

export async function createLecturerAssignmentReference(
  databaseUrl: string,
  userId: string,
  nip: string,
): Promise<LecturerAssignmentReference> {
  const client = postgres(databaseUrl, { max: 1 });
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

  const reference: LecturerAssignmentReference = {
    classId: randomUUID(),
    courseId: randomUUID(),
    lecturerId: "",
    programId: randomUUID(),
    semesterId: randomUUID(),
  };

  try {
    return await client.begin(async (transaction) => {
      await transaction.unsafe("SELECT set_config('app.user_id', $1, true)", [userId]);

      const [lecturer] = await transaction.unsafe<{ id: string }[]>(
        "SELECT id FROM academic.dosen WHERE nip = $1",
        [nip],
      );

      if (!lecturer) throw new Error("The lecturer UI did not persist the selected lecturer.");
      reference.lecturerId = lecturer.id;

      let startYear: number | undefined;

      for (let attempt = 0; attempt < 20; attempt += 1) {
        const candidate = 1900 + (Number.parseInt(randomUUID().slice(0, 4), 16) % 8000);

        const [existing] = await transaction.unsafe<{ id: string }[]>(
          "SELECT id FROM academic.tahun_ajaran WHERE tahun_mulai = $1 AND semester = 'Genap' LIMIT 1",
          [candidate],
        );

        if (!existing) {
          startYear = candidate;
          break;
        }
      }

      if (startYear === undefined) {
        throw new Error("Could not find an unused year for the lecturer assignment fixture.");
      }

      await transaction.unsafe(
        "INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default) VALUES ($1, $2, $3, $4, $5)",
        [reference.programId, "PG-" + suffix, "Prodi Dosen E2E", "S2", 30],
      );
      await transaction.unsafe(
        "INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active) VALUES ($1, $2, $3, 'Genap', false)",
        [reference.semesterId, startYear, startYear + 1],
      );
      await transaction.unsafe(
        "INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id) VALUES ($1, $2, $3, $4)",
        [reference.courseId, "MK-" + suffix, "Mata Kuliah Dosen E2E", reference.programId],
      );
      await transaction.unsafe(
        "INSERT INTO academic.kelas (id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas) VALUES ($1, $2, $3, $4, $5, $6)",
        [
          reference.classId,
          reference.courseId,
          reference.semesterId,
          reference.programId,
          startYear,
          "Kelas Dosen E2E " + suffix,
        ],
      );
      await transaction.unsafe(
        "INSERT INTO academic.kelas_dosen (kelas_id, dosen_id, peran) VALUES ($1, $2, 'pjmk')",
        [reference.classId, reference.lecturerId],
      );

      return reference;
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

export async function lecturerAssignmentExists(
  databaseUrl: string,
  userId: string,
  reference: LecturerAssignmentReference,
): Promise<boolean> {
  const client = postgres(databaseUrl, { max: 1 });

  try {
    return await client.begin(async (transaction) => {
      await transaction.unsafe("SELECT set_config('app.user_id', $1, true)", [userId]);

      const [assignment] = await transaction.unsafe<{ id: string }[]>(
        "SELECT id FROM academic.kelas_dosen WHERE kelas_id = $1 AND dosen_id = $2",
        [reference.classId, reference.lecturerId],
      );

      return assignment !== undefined;
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

export async function cleanupLecturerManagementFixture(
  databaseUrl: string,
  userId: string,
  nips: string | string[],
  reference?: LecturerAssignmentReference,
): Promise<void> {
  const client = postgres(databaseUrl, { max: 1 });

  try {
    await client.begin(async (transaction) => {
      await transaction.unsafe("SELECT set_config('app.user_id', $1, true)", [userId]);

      if (reference) {
        await transaction.unsafe("DELETE FROM academic.kelas_dosen WHERE kelas_id = $1", [
          reference.classId,
        ]);
        await transaction.unsafe("DELETE FROM academic.kelas WHERE id = $1", [reference.classId]);
        await transaction.unsafe("DELETE FROM academic.mata_kuliah WHERE id = $1", [
          reference.courseId,
        ]);
        await transaction.unsafe("DELETE FROM academic.tahun_ajaran WHERE id = $1", [
          reference.semesterId,
        ]);
        await transaction.unsafe("DELETE FROM academic.program_studi WHERE id = $1", [
          reference.programId,
        ]);
      }

      await transaction.unsafe("DELETE FROM academic.dosen WHERE nip = ANY($1::text[])", [
        Array.isArray(nips) ? nips : [nips],
      ]);
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}
