import "server-only";
import { createClassesService } from "@/modules/classes";
import { PostgresClassesRepository } from "@/modules/classes/server";

export const classesDataService = createClassesService(new PostgresClassesRepository());
