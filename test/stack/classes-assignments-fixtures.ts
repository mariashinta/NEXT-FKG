import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Administrator } from "@/modules/identity";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import { createClassesInfoFixture, removeClassesInfoFixture } from "./classes-info-fixtures";

export type AssignmentLecturerFixture = {
  id: string;
  nip: string;
  name: string;
  department: string;
  active: boolean;
};

export type ClassesAssignmentFixture = {
  classInfo: Awaited<ReturnType<typeof createClassesInfoFixture>>;
  lecturers: AssignmentLecturerFixture[];
};

export async function createClassesAssignmentFixture(
  administrator: Administrator,
): Promise<ClassesAssignmentFixture> {
  const classInfo = await createClassesInfoFixture(administrator);

  const lecturers = [
    {
      id: randomUUID(),
      nip: `1980${classInfo.suffix}01`,
      name: "Dosen Assignment Satu",
      department: "Konservasi Gigi",
      active: true,
    },
    {
      id: randomUUID(),
      nip: `1980${classInfo.suffix}02`,
      name: "Dosen Assignment Dua",
      department: "Konservasi Gigi",
      active: true,
    },
    {
      id: randomUUID(),
      nip: `1980${classInfo.suffix}03`,
      name: "Dosen Assignment Tiga",
      department: "Prostodonsia",
      active: true,
    },
    {
      id: randomUUID(),
      nip: `1980${classInfo.suffix}04`,
      name: "Dosen Assignment Nonaktif",
      department: "Konservasi Gigi",
      active: false,
    },
  ];

  try {
    const values = sql.join(
      lecturers.map(
        ({ id, nip, name, department, active }) =>
          sql`(${id}::uuid, ${nip}, ${name}, ${department}, ${active})`,
      ),
      sql`,`,
    );

    await withIdentityRlsContext(administrator.id, (transaction) =>
      transaction.execute(sql`
        INSERT INTO academic.dosen (id, nip, nama, departemen, is_active)
        VALUES ${values}
      `),
    );
  } catch (error) {
    await removeClassesInfoFixture(administrator, classInfo, []);
    throw error;
  }

  return { classInfo, lecturers };
}

export async function removeClassesAssignmentFixture(
  administrator: Administrator,
  fixture: ClassesAssignmentFixture,
  classIds: string[],
): Promise<void> {
  await withIdentityRlsContext(administrator.id, async (transaction) => {
    for (const classId of classIds) {
      await transaction.execute(sql`DELETE FROM academic.kelas_dosen WHERE kelas_id = ${classId}`);
    }
  });

  await removeClassesInfoFixture(administrator, fixture.classInfo, classIds);

  await withIdentityRlsContext(administrator.id, async (transaction) => {
    for (const lecturer of fixture.lecturers) {
      await transaction.execute(sql`DELETE FROM academic.dosen WHERE id = ${lecturer.id}`);
    }
  });
}
