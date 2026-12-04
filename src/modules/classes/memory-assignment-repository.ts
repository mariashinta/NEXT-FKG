import { randomUUID } from "node:crypto";
import { ClassesRepositoryError } from "./repository";
import { MemoryClassReadModel } from "./memory-read-repository";
import type { MemoryAssignment, MemoryLecturer } from "./memory-read-repository";
import type { ClassContext, ClassRecord, UUID } from "./types";

export class MemoryClassAssignmentRepository {
  constructor(
    private readonly classes: ReadonlyMap<UUID, ClassRecord>,
    private readonly lecturers: ReadonlyMap<UUID, MemoryLecturer>,
    private readonly assignments: MemoryAssignment[],
    private readonly readModel: MemoryClassReadModel,
  ) {}

  async setPjmk(_actorId: UUID, classId: UUID, lecturerId: UUID): Promise<ClassContext> {
    this.requireClass(classId);
    const lecturer = this.requireActiveLecturer(lecturerId);

    const existing = this.assignments.find(
      (assignment) => assignment.classId === classId && assignment.role === "pjmk",
    );

    if (existing) {
      existing.lecturer = this.assignmentLecturer(lecturer);
    } else {
      this.assignments.push({
        classId,
        assignmentId: randomUUID(),
        role: "pjmk",
        lecturer: this.assignmentLecturer(lecturer),
      });
    }

    return this.readModel.getClassContext(classId);
  }

  async addLecturers(_actorId: UUID, classId: UUID, lecturerIds: UUID[]): Promise<ClassContext> {
    this.requireClass(classId);

    if (lecturerIds.length === 0 || new Set(lecturerIds).size !== lecturerIds.length) {
      throw new ClassesRepositoryError("VALIDATION_ERROR", {
        field: "lecturerIds",
        message: "Pilih setiap dosen satu kali.",
      });
    }

    const selected = lecturerIds.map((lecturerId) => this.requireActiveLecturer(lecturerId));

    const existingIds = new Set(
      this.assignments
        .filter((assignment) => assignment.classId === classId && assignment.role === "pengampu")
        .map((assignment) => assignment.lecturer.id),
    );

    if (selected.some((lecturer) => existingIds.has(lecturer.id))) {
      throw new ClassesRepositoryError("CONFLICT");
    }

    for (const lecturer of selected) {
      this.assignments.push({
        classId,
        assignmentId: randomUUID(),
        role: "pengampu",
        lecturer: this.assignmentLecturer(lecturer),
      });
    }

    return this.readModel.getClassContext(classId);
  }

  async removeAssignment(_actorId: UUID, classId: UUID, assignmentId: UUID): Promise<ClassContext> {
    this.requireClass(classId);

    const index = this.assignments.findIndex(
      (assignment) => assignment.classId === classId && assignment.assignmentId === assignmentId,
    );

    const assignment = this.assignments[index];

    if (!assignment) throw new ClassesRepositoryError("NOT_FOUND");

    if (assignment.role !== "pengampu") {
      throw new ClassesRepositoryError("INVALID_TRANSITION", {
        field: "assignmentId",
        message: "Hapus hanya tersedia untuk Dosen Pengampu.",
      });
    }

    this.assignments.splice(index, 1);

    return this.readModel.getClassContext(classId);
  }

  private requireClass(classId: UUID): void {
    if (!this.classes.has(classId)) throw new ClassesRepositoryError("NOT_FOUND");
  }

  private requireActiveLecturer(lecturerId: UUID): MemoryLecturer {
    const lecturer = this.lecturers.get(lecturerId);

    if (!lecturer) throw new ClassesRepositoryError("NOT_FOUND");

    if (!lecturer.active) throw new ClassesRepositoryError("INVALID_TRANSITION");

    return lecturer;
  }

  private assignmentLecturer(lecturer: MemoryLecturer): MemoryAssignment["lecturer"] {
    return {
      id: lecturer.id,
      nip: lecturer.nip,
      name: lecturer.name,
      department: lecturer.department,
    };
  }
}
