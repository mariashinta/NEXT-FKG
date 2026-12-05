import "server-only";
import { createGradeSheetService } from "@/modules/grades";
import { PostgresGradeSheetRepository } from "@/modules/grades/server";

export const gradesDataService = createGradeSheetService(new PostgresGradeSheetRepository());
