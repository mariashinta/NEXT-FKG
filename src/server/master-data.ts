import "server-only";
import { createProgramService, createSemesterService } from "@/modules/master-data";
import { PostgresProgramRepository } from "@/modules/master-data/postgres-program-repository";
import { PostgresSemesterRepository } from "@/modules/master-data/postgres-semester-repository";

export const programDataService = createProgramService(new PostgresProgramRepository());

export const semesterDataService = createSemesterService(new PostgresSemesterRepository());
