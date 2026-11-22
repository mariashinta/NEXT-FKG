import {
  activeRosterSchema,
  classContextSchema,
  classRecordSchema,
  rosterSnapshotSchema,
} from "./schemas";
import { classContextMock, classRecordMock } from "./mocks";
import { emptyPage } from "@/modules/shared";
import type { Page } from "@/modules/shared";
import type {
  ActiveRoster,
  ClassChanges,
  ClassContext,
  ClassFilters,
  ClassInput,
  ClassRecord,
  ClassesRepository,
  RosterSnapshot,
  TransactionToken,
  UUID,
} from "./types";

const emptyRoster: ActiveRoster = activeRosterSchema.parse({
  classId: classRecordMock.id,
  rosterVersion: 0,
  students: [],
});

export class MemoryClassesRepository implements ClassesRepository {
  createClass(_input: ClassInput): ClassRecord {
    return classRecordSchema.parse(classRecordMock);
  }

  updateClassInfo(_classId: UUID, _changes: ClassChanges): ClassRecord {
    return classRecordSchema.parse(classRecordMock);
  }

  listClasses(_filters?: ClassFilters): Page<ClassContext> {
    return emptyPage<ClassContext>();
  }

  getClassContext(_classId: UUID): ClassContext {
    return classContextSchema.parse(classContextMock);
  }

  listActiveRoster(_classId: UUID): ActiveRoster {
    return activeRosterSchema.parse(emptyRoster);
  }

  lockRosterForGradeWrite(_classId: UUID, _tx: TransactionToken): RosterSnapshot {
    return rosterSnapshotSchema.parse({ rosterVersion: 0, studentIds: [] });
  }

  addStudents(_classId: UUID, _studentIds: UUID[]): ActiveRoster {
    return activeRosterSchema.parse(emptyRoster);
  }

  removeStudent(_classId: UUID, _studentId: UUID): ActiveRoster {
    return activeRosterSchema.parse(emptyRoster);
  }

  setPjmk(_classId: UUID, _lecturerId: UUID): ClassContext {
    return classContextSchema.parse(classContextMock);
  }

  addLecturers(_classId: UUID, _lecturerIds: UUID[]): ClassContext {
    return classContextSchema.parse(classContextMock);
  }

  removeAssignment(_classId: UUID, _assignmentId: UUID): ClassContext {
    return classContextSchema.parse(classContextMock);
  }

  countClassesInActiveSemesters(): number {
    return 0;
  }
}
