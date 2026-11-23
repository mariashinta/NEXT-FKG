import "server-only";
import { createProgramService } from "@/modules/master-data";
import { PostgresProgramRepository } from "@/modules/master-data/postgres-program-repository";

export const programDataService = createProgramService(new PostgresProgramRepository());
