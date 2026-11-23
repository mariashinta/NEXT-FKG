import "server-only";
import {
  createLecturerService,
  createProgramService,
  createSemesterService,
} from "@/modules/master-data";
import { PostgresLecturerRepository } from "@/modules/master-data/postgres-lecturer-repository";
import { PostgresProgramRepository } from "@/modules/master-data/postgres-program-repository";
import { PostgresSemesterRepository } from "@/modules/master-data/postgres-semester-repository";

export const programDataService = createProgramService(new PostgresProgramRepository());

export const semesterDataService = createSemesterService(new PostgresSemesterRepository());

export const lecturerDataService = createLecturerService(new PostgresLecturerRepository());
