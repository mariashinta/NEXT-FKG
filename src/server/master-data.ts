import "server-only";
import {
  createCourseService,
  createLecturerService,
  createProgramService,
  createSemesterService,
  createStudentService,
} from "@/modules/master-data";
import { PostgresLecturerRepository } from "@/modules/master-data/postgres-lecturer-repository";
import { PostgresCourseRepository } from "@/modules/master-data/postgres-course-repository";
import { PostgresProgramRepository } from "@/modules/master-data/postgres-program-repository";
import { PostgresSemesterRepository } from "@/modules/master-data/postgres-semester-repository";
import { PostgresStudentRepository } from "@/modules/master-data/postgres-student-repository";

export const programDataService = createProgramService(new PostgresProgramRepository());

export const semesterDataService = createSemesterService(new PostgresSemesterRepository());

export const lecturerDataService = createLecturerService(new PostgresLecturerRepository());

export const studentDataService = createStudentService(new PostgresStudentRepository());

export const courseDataService = createCourseService(new PostgresCourseRepository());
