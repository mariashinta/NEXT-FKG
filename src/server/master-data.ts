import "server-only";
import type { Administrator } from "@/modules/identity";
import {
  createCourseService,
  createLecturerService,
  createLecturerImportService,
  createProgramService,
  createSemesterService,
  createStudentImportService,
  createStudentService,
} from "@/modules/master-data";
import type { ProgramDto } from "@/modules/master-data";
import { success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { PostgresLecturerRepository } from "@/modules/master-data/postgres-lecturer-repository";
import { PostgresLecturerImportRepository } from "@/modules/master-data/postgres-lecturer-import-repository";
import { PostgresCourseRepository } from "@/modules/master-data/postgres-course-repository";
import { PostgresProgramRepository } from "@/modules/master-data/postgres-program-repository";
import { PostgresSemesterRepository } from "@/modules/master-data/postgres-semester-repository";
import { PostgresStudentRepository } from "@/modules/master-data/postgres-student-repository";
import { PostgresStudentImportRepository } from "@/modules/master-data/postgres-student-import-repository";

export const programDataService = createProgramService(new PostgresProgramRepository());

export const semesterDataService = createSemesterService(new PostgresSemesterRepository());

export const lecturerDataService = createLecturerService(new PostgresLecturerRepository());

export const studentDataService = createStudentService(new PostgresStudentRepository());

export const studentImportService = createStudentImportService(
  new PostgresStudentImportRepository(),
);

export const lecturerImportService = createLecturerImportService(
  new PostgresLecturerImportRepository(),
);

export const courseDataService = createCourseService(new PostgresCourseRepository());

export async function listCourseStudyProgramOptions(
  actor: Administrator,
): Promise<Result<ProgramDto[]>> {
  const firstPage = await programDataService.list(actor, { page: 1, limit: 100 });

  if (!firstPage.ok) return firstPage;

  const pageCount = Math.ceil(firstPage.data.total / firstPage.data.limit);

  const remainingPages = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) =>
      programDataService.list(actor, { page: index + 2, limit: 100 }),
    ),
  );

  const programs: ProgramDto[] = [...firstPage.data.items];

  for (const page of remainingPages) {
    if (!page.ok) return page;

    programs.push(...page.data.items);
  }

  return success(programs);
}
