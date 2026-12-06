import "server-only";
import { createGradesService } from "@/modules/grades";
import { PostgresGradesRepository } from "@/modules/grades/server";

export const gradesDataService = createGradesService(new PostgresGradesRepository());
