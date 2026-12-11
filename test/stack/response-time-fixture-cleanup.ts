import { sql } from "drizzle-orm";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import type { ResponseTimeFixture } from "./response-time-fixtures";

function idList(ids: string[]) {
  return sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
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
