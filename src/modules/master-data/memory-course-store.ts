import { randomUUID } from "node:crypto";
import { emptyPage } from "@/modules/shared";
import { courseDtoSchema, programDtoSchema } from "./schemas";
import { masterDataMocks } from "./mocks";
import type { CourseCreateData } from "./course-schemas";
import type {
  ClassCreationOptions,
  CourseDto,
  MasterFilters,
  Page,
  SemesterDto,
  UUID,
  UpdateInput,
} from "./types";

export class MemoryCourseStore {
  private readonly courses = new Map<UUID, CourseDto>();

  list(filters?: MasterFilters): Page<CourseDto> {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 25;

    const courses = [...this.courses.values()]
      .filter(
        (course) => filters?.programId === undefined || course.programId === filters.programId,
      )
      .filter(
        (course) =>
          filters?.search === undefined ||
          `${course.code} ${course.name}`.toLowerCase().includes(filters.search.toLowerCase()),
      )
      .sort(
        (first, second) =>
          first.code.localeCompare(second.code) || first.id.localeCompare(second.id),
      );

    return {
      items: courses.slice((page - 1) * limit, page * limit),
      page,
      limit,
      total: courses.length,
    };
  }

  get(id: UUID): CourseDto {
    return this.courses.get(id) ?? courseDtoSchema.parse(masterDataMocks.course);
  }

  create(input: CourseCreateData): CourseDto {
    const timestamp = new Date().toISOString();

    const course = courseDtoSchema.parse({
      id: randomUUID(),
      code: input.code,
      name: input.name,
      programId: input.programId,
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    this.courses.set(course.id, course);

    return course;
  }

  update(id: UUID, changes: UpdateInput): CourseDto {
    const current = this.courses.get(id);

    if (!current) return courseDtoSchema.parse(masterDataMocks.course);

    const updated = courseDtoSchema.parse({
      ...current,
      code: "code" in changes ? (changes.code ?? current.code) : current.code,
      name: "name" in changes ? (changes.name ?? current.name) : current.name,
      programId:
        "programId" in changes ? (changes.programId ?? current.programId) : current.programId,
      updatedAt: new Date().toISOString(),
    });

    this.courses.set(id, updated);

    return updated;
  }

  remove(id: UUID): void {
    this.courses.delete(id);
  }

  classCreationOptions(
    programId: UUID | undefined,
    semesters: SemesterDto[],
  ): ClassCreationOptions {
    return {
      semesters,
      programs: [programDtoSchema.parse(masterDataMocks.program)],
      courses: programId
        ? this.list({ programId, limit: 100 }).items
        : emptyPage<CourseDto>().items,
    };
  }
}
