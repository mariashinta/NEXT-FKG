import type {
  ArchiveKind,
  MemoryArchiveClassSeed,
  MemoryArchiveEntryRecord,
} from "@/modules/archive";
import type { ProgramDto, SemesterDto, StudentDto } from "@/modules/master-data";

export const fixtureActorId = "a4a12437-f38c-4405-9f97-33f22b3e3032";

export const programS2: ProgramDto = {
  id: "68cc047d-0864-4207-a41b-1674139a1fac",
  code: "S2-MIKG",
  name: "Magister Ilmu Kedokteran Gigi",
  level: "S2",
  defaultCapacity: 30,
  createdAt: "2026-11-22T02:00:00Z",
  updatedAt: "2026-11-22T02:00:00Z",
};

export const programPpdgs: ProgramDto = {
  id: "b4ab0a6d-e996-4f50-8751-ff7af0a8df02",
  code: "PPDGS-KONS",
  name: "Konservasi Gigi",
  level: "PPDGS",
  defaultCapacity: 15,
  createdAt: "2026-11-22T02:00:00Z",
  updatedAt: "2026-11-22T02:00:00Z",
};

export const activeGanjilSemester: SemesterDto = {
  id: "dd776cbf-e06d-40e7-ac8c-a2a68fde92b0",
  startYear: 2026,
  endYear: 2027,
  term: "Ganjil",
  active: true,
  createdAt: "2026-11-22T02:00:00Z",
  updatedAt: "2026-11-22T02:00:00Z",
};

export const activeGenapSemester: SemesterDto = {
  id: "21111111-1111-4111-8111-111111111111",
  startYear: 2026,
  endYear: 2027,
  term: "Genap",
  active: true,
  createdAt: "2026-11-22T02:00:00Z",
  updatedAt: "2026-11-22T02:00:00Z",
};

export const inactiveSemester: SemesterDto = {
  id: "11111111-1111-4111-8111-111111111111",
  startYear: 2025,
  endYear: 2026,
  term: "Genap",
  active: false,
  createdAt: "2026-11-22T02:00:00Z",
  updatedAt: "2026-11-22T02:00:00Z",
};

export const courseMikg = {
  id: "aa344fb4-90e4-45c8-b458-70366c8e9182",
  programId: programS2.id,
  code: "IKG601",
  name: "Metodologi Penelitian",
};

export const courseKons = {
  id: "51938afd-1f67-46ad-94ac-6643395d8841",
  programId: programPpdgs.id,
  code: "KONS601",
  name: "Endodontik Lanjut",
};

export function makeStudent(
  id: string,
  nim: string,
  status: StudentDto["status"],
  programId = programS2.id,
): StudentDto {
  return {
    id,
    nim,
    name: `Mahasiswa ${nim}`,
    cohortYear: 2026,
    programId,
    status,
    email: null,
    phone: null,
    createdAt: "2026-11-22T02:00:00Z",
    updatedAt: "2026-11-22T02:00:00Z",
  };
}

export function makeArchiveClass(
  id: string,
  semester: SemesterDto,
  program: ProgramDto,
  course: { id: string; code: string; name: string },
): MemoryArchiveClassSeed {
  return {
    id,
    name: `${program.level} - ${program.code} - 2026`,
    semester,
    program,
    course,
  };
}

export function makeArchiveEntry(
  id: string,
  classId: string,
  kind: ArchiveKind,
  createdAt: string,
): MemoryArchiveEntryRecord {
  return {
    id,
    classId,
    kind,
    fileName: `${kind.toUpperCase()}.pdf`,
    fileSize: 1024,
    fileType: "application/pdf",
    uploadedBy: fixtureActorId,
    createdAt,
    objectKey: `archive/${classId}/${id}`,
  };
}
