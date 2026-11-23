import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Administrator } from "@/modules/identity";
import type { StudentDto } from "@/modules/master-data";
import { createProgramService } from "@/modules/master-data/program-service";
import { PostgresProgramRepository } from "@/modules/master-data/postgres-program-repository";
import { createStudentService } from "@/modules/master-data/student-service";
import { PostgresStudentRepository } from "@/modules/master-data/postgres-student-repository";
import { withIdentityRlsContext } from "@/server/db/identity-context";
import {
  kelas,
  kelasMahasiswa,
  mahasiswa,
  mataKuliah,
  programStudi,
  tahunAjaran,
} from "@/server/db/schema";

export const studentService = createStudentService(new PostgresStudentRepository());
export const programService = createProgramService(new PostgresProgramRepository());

export async function cleanupStudent(
  administratorId: string,
  studentId: string | null,
  programId: string,
): Promise<void> {
  await withIdentityRlsContext(administratorId, async (transaction) => {
    if (studentId) {
      await transaction.delete(mahasiswa).where(eq(mahasiswa.id, studentId));
    }

    await transaction.delete(mahasiswa).where(eq(mahasiswa.programStudiId, programId));
    await transaction.delete(programStudi).where(eq(programStudi.id, programId));
  });
}

export async function withStudentFixture(
  actor: Administrator,
  operation: (student: StudentDto, programId: string) => Promise<void>,
): Promise<void> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

  const program = await programService.create(actor, {
    code: `TDD-${suffix}`,
    name: "Program Studi Mahasiswa Uji",
    level: "S2",
    defaultCapacity: 20,
  });

  if (!program.ok) throw new Error(program.error.message);

  let studentId: string | null = null;

  try {
    const student = await studentService.create(actor, {
      nim: `TDD${suffix}`,
      name: "Dewi Mahasiswa TDD",
      cohortYear: new Date().getFullYear(),
      programId: program.data.id,
    });

    if (!student.ok) throw new Error(student.error.message);

    studentId = student.data.id;
    await operation(student.data, program.data.id);
  } finally {
    await cleanupStudent(actor.id, studentId, program.data.id);
  }
}

export async function withReferencedStudentFixture(
  actor: Administrator,
  operation: (studentId: string, nim: string, classId: string) => Promise<void>,
): Promise<void> {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();

  const program = await programService.create(actor, {
    code: `TDD-${suffix}`,
    name: "Program Studi Riwayat Uji",
    level: "S2",
    defaultCapacity: 20,
  });

  if (!program.ok) throw new Error(program.error.message);

  const student = await studentService.create(actor, {
    nim: `TDD${suffix}`,
    name: "Mahasiswa Riwayat Uji",
    cohortYear: new Date().getFullYear(),
    programId: program.data.id,
  });

  if (!student.ok) {
    await cleanupStudent(actor.id, null, program.data.id);
    throw new Error(student.error.message);
  }

  const yearId = randomUUID();
  const courseId = randomUUID();
  const classId = randomUUID();
  const yearStart = 5000 + (Number.parseInt(suffix.slice(0, 4), 16) % 4000);

  try {
    await withIdentityRlsContext(actor.id, async (transaction) => {
      await transaction.insert(tahunAjaran).values({
        id: yearId,
        tahunMulai: yearStart,
        tahunSelesai: yearStart + 1,
        semester: "Ganjil",
      });
      await transaction.insert(mataKuliah).values({
        id: courseId,
        kode: `MK-${suffix}`,
        nama: "Mata Kuliah Riwayat Uji",
        programStudiId: program.data.id,
      });
      await transaction.insert(kelas).values({
        id: classId,
        mataKuliahId: courseId,
        tahunAjaranId: yearId,
        programStudiId: program.data.id,
        tahunAngkatan: new Date().getFullYear(),
        namaKelas: `Kelas Riwayat ${suffix}`,
      });
      await transaction
        .insert(kelasMahasiswa)
        .values({ kelasId: classId, mahasiswaId: student.data.id });
    });

    await operation(student.data.id, student.data.nim, classId);
  } finally {
    await withIdentityRlsContext(actor.id, async (transaction) => {
      await transaction.delete(kelasMahasiswa).where(eq(kelasMahasiswa.kelasId, classId));
      await transaction.delete(kelas).where(eq(kelas.id, classId));
      await transaction.delete(mataKuliah).where(eq(mataKuliah.id, courseId));
      await transaction.delete(tahunAjaran).where(eq(tahunAjaran.id, yearId));
      await transaction.delete(mahasiswa).where(eq(mahasiswa.id, student.data.id));
      await transaction.delete(programStudi).where(eq(programStudi.id, program.data.id));
    });
  }
}
