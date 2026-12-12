import { classContextSchema } from "./schemas";
import { ClassesRepositoryError } from "./repository";
import type { CourseDto, LecturerDto, ProgramDto, SemesterDto } from "@/modules/master-data";
import type { Page } from "@/modules/shared";
import type {
  ClassContext,
  ClassFilterData,
  ClassPickerClass,
  ClassPickerCourseOption,
  ClassPickerFilterData,
  ClassPickerOptions,
  ClassPickerProgramOption,
  ClassRecord,
  UUID,
} from "./types";

export type MemoryProgram = Pick<ProgramDto, "id" | "code" | "level"> &
  Partial<Pick<ProgramDto, "name">>;

export type MemorySemester = Pick<SemesterDto, "id" | "active"> &
  Partial<Pick<SemesterDto, "startYear" | "endYear" | "term">>;

export type MemoryCourse = Pick<CourseDto, "id" | "programId"> &
  Partial<Pick<CourseDto, "code" | "name">>;

export type MemoryLecturer = Pick<LecturerDto, "id" | "nip" | "name" | "department" | "active">;

export type MemoryAssignment = {
  classId: UUID;
  assignmentId: UUID;
  role: "pjmk" | "pengampu";
  lecturer: Pick<LecturerDto, "id" | "nip" | "name" | "department">;
};

export type MemoryRosterMembership = { classId: UUID; studentId: UUID; active: boolean };

export type MemoryClassReadState = {
  programs: ReadonlyMap<UUID, MemoryProgram>;
  semesters: ReadonlyMap<UUID, MemorySemester>;
  courses: ReadonlyMap<UUID, MemoryCourse>;
  classes: ReadonlyMap<UUID, ClassRecord>;
  assignments: MemoryAssignment[];
  rosterMemberships: MemoryRosterMembership[];
};

type PickerFacets = {
  programs: ClassPickerProgramOption[];
  courses: ClassPickerCourseOption[];
};

function compareText(left: string, right: string): number {
  if (left < right) return -1;

  if (left > right) return 1;

  return 0;
}

function requireMasters(record: ClassRecord, state: MemoryClassReadState) {
  const semester = state.semesters.get(record.semesterId);
  const program = state.programs.get(record.programId);
  const course = state.courses.get(record.courseId);

  if (!semester || !program || !course) throw new ClassesRepositoryError("NOT_FOUND");

  return { semester, program, course };
}

function sortAssignments(assignments: MemoryAssignment[], classId: UUID): MemoryAssignment[] {
  return assignments
    .filter((assignment) => assignment.classId === classId)
    .sort(
      (left, right) =>
        compareText(left.lecturer.nip, right.lecturer.nip) ||
        compareText(left.assignmentId, right.assignmentId),
    );
}

function attachAssignments(context: ClassContext, assignments: MemoryAssignment[]): void {
  for (const assignment of assignments) {
    const assigned = { assignmentId: assignment.assignmentId, lecturer: assignment.lecturer };

    if (assignment.role === "pjmk") context.pjmk = assigned;

    if (assignment.role === "pengampu") context.lecturers.push(assigned);
  }
}

function makeClassContext(record: ClassRecord, state: MemoryClassReadState): ClassContext {
  const { semester, program, course } = requireMasters(record, state);

  const context: ClassContext = classContextSchema.parse({
    ...record,
    semester: {
      id: semester.id,
      startYear: semester.startYear,
      endYear: semester.endYear,
      term: semester.term,
      active: semester.active,
    },
    program: {
      id: program.id,
      code: program.code,
      name: program.name,
      level: program.level,
    },
    course: {
      id: course.id,
      code: course.code,
      name: course.name,
    },
    pjmk: null,
    lecturers: [],
    activeStudentCount: state.rosterMemberships.filter(
      (membership) => membership.classId === record.id && membership.active,
    ).length,
  });

  attachAssignments(context, sortAssignments(state.assignments, record.id));

  return classContextSchema.parse(context);
}

export class MemoryClassReadModel {
  constructor(private readonly state: MemoryClassReadState) {}

  listClasses(filters: ClassFilterData): Page<ClassContext> {
    const contexts = [...this.state.classes.values()]
      .flatMap((record) => {
        const matchesSemester =
          filters.semesterId === undefined || record.semesterId === filters.semesterId;

        const matchesProgram =
          filters.programId === undefined || record.programId === filters.programId;

        return matchesSemester && matchesProgram ? [makeClassContext(record, this.state)] : [];
      })
      .sort((left, right) => compareText(left.name, right.name) || compareText(left.id, right.id));

    const offset = (filters.page - 1) * filters.limit;

    return {
      items: contexts.slice(offset, offset + filters.limit),
      page: filters.page,
      limit: filters.limit,
      total: contexts.length,
    };
  }

  listClassPickerOptions(filters: ClassPickerFilterData): ClassPickerOptions {
    const semesterClasses = [...this.state.classes.values()].filter(
      (record) => record.semesterId === filters.semesterId,
    );

    const facets = this.pickerFacets(semesterClasses, filters.programId);
    const matches = this.pickerClasses(semesterClasses, filters);

    return {
      classes: { items: matches.slice(0, filters.limit), total: matches.length },
      programs: facets.programs,
      courses: facets.courses,
    };
  }

  private pickerFacets(semesterClasses: ClassRecord[], programId: UUID | undefined): PickerFacets {
    const programs = new Map<UUID, ClassPickerProgramOption>();
    const courses = new Map<UUID, ClassPickerCourseOption>();

    for (const record of semesterClasses) {
      const program = this.state.programs.get(record.programId);
      const course = this.state.courses.get(record.courseId);

      if (!program || !course) throw new ClassesRepositoryError("NOT_FOUND");

      programs.set(program.id, {
        id: program.id,
        code: program.code,
        name: program.name ?? program.code,
      });

      if (programId === undefined || record.programId === programId) {
        courses.set(course.id, {
          id: course.id,
          code: course.code ?? "",
          name: course.name ?? course.code ?? "",
        });
      }
    }

    return {
      programs: [...programs.values()].sort(
        (left, right) => compareText(left.name, right.name) || compareText(left.id, right.id),
      ),
      courses: [...courses.values()].sort(
        (left, right) => compareText(left.name, right.name) || compareText(left.id, right.id),
      ),
    };
  }

  private pickerClasses(
    semesterClasses: ClassRecord[],
    filters: ClassPickerFilterData,
  ): ClassPickerClass[] {
    const query = filters.query?.toLowerCase();
    const matches: ClassPickerClass[] = [];

    for (const record of semesterClasses) {
      const matchesProgram =
        filters.programId === undefined || record.programId === filters.programId;

      const matchesCourse = filters.courseId === undefined || record.courseId === filters.courseId;

      const matchesQuery =
        query === undefined ||
        record.name.toLowerCase().includes(query) ||
        String(record.cohortYear).includes(query);

      if (!matchesProgram || !matchesCourse || !matchesQuery) continue;

      matches.push({
        id: record.id,
        name: record.name,
        cohortYear: record.cohortYear,
        programId: record.programId,
        courseId: record.courseId,
      });
    }

    return matches.sort(
      (left, right) => compareText(left.name, right.name) || compareText(left.id, right.id),
    );
  }

  listActiveSemesterClasses(limit: number): ClassContext[] {
    return [...this.state.classes.values()]
      .filter((record) => this.state.semesters.get(record.semesterId)?.active === true)
      .flatMap((record) => [makeClassContext(record, this.state)])
      .sort((left, right) => compareText(left.name, right.name) || compareText(left.id, right.id))
      .slice(0, limit);
  }

  getClassContext(classId: UUID): ClassContext {
    const record = this.state.classes.get(classId);

    if (!record) throw new ClassesRepositoryError("NOT_FOUND");

    return makeClassContext(record, this.state);
  }
}
