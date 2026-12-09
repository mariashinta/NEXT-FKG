import type { ArchiveCompleteness, ArchiveSummaryRow } from "@/modules/archive/client";
import type { ProgramDto, SemesterDto } from "@/modules/master-data";

const timestamp = "2026-12-08T04:00:00Z";

export const activeSemesterId = "11111111-1111-4111-8111-111111111111";
export const inactiveSemesterId = "22222222-2222-4222-8222-222222222222";
export const programS2Id = "33333333-3333-4333-8333-333333333333";
export const programS3Id = "44444444-4444-4444-8444-444444444444";
export const completeClassId = "55555555-5555-4555-8555-555555555555";
export const partialClassId = "66666666-6666-4666-8666-666666666666";
export const pendingClassId = "77777777-7777-4777-8777-777777777777";

export const summarySemestersFixture: SemesterDto[] = [
  {
    id: activeSemesterId,
    startYear: 2026,
    endYear: 2027,
    term: "Ganjil",
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: inactiveSemesterId,
    startYear: 2025,
    endYear: 2026,
    term: "Genap",
    active: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];

export const summaryProgramsFixture: ProgramDto[] = [
  {
    id: programS2Id,
    code: "S2-MIKG",
    name: "Magister Ilmu Kedokteran Gigi",
    level: "S2",
    defaultCapacity: 30,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: programS3Id,
    code: "S3-DIKG",
    name: "Doktor Ilmu Kedokteran Gigi",
    level: "S3",
    defaultCapacity: 20,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];

export const summaryRowsFixture: ArchiveSummaryRow[] = [
  {
    classId: completeClassId,
    className: "S2 - MIKG - 2026",
    semester: {
      id: activeSemesterId,
      startYear: 2026,
      endYear: 2027,
      term: "Ganjil",
      active: true,
    },
    program: {
      id: programS2Id,
      code: "S2-MIKG",
      name: "Magister Ilmu Kedokteran Gigi",
      level: "S2",
    },
    course: {
      id: "88888888-8888-4888-8888-888888888888",
      code: "MIKG601",
      name: "Metodologi Penelitian",
    },
    dhk: "sudah_unggah",
    dhun: "sudah_unggah",
    completedKinds: 2,
    lastChangedAt: "2026-12-09T04:30:00Z",
  },
  {
    classId: partialClassId,
    className: "S2 - MIKG - 2025",
    semester: {
      id: inactiveSemesterId,
      startYear: 2025,
      endYear: 2026,
      term: "Genap",
      active: false,
    },
    program: {
      id: programS2Id,
      code: "S2-MIKG",
      name: "Magister Ilmu Kedokteran Gigi",
      level: "S2",
    },
    course: {
      id: "99999999-9999-4999-8999-999999999999",
      code: "MIKG602",
      name: "Biostatistika",
    },
    dhk: "sudah_unggah",
    dhun: "menunggu",
    completedKinds: 1,
    lastChangedAt: "2026-12-08T10:15:00Z",
  },
  {
    classId: pendingClassId,
    className: "S3 - DIKG - 2026",
    semester: {
      id: activeSemesterId,
      startYear: 2026,
      endYear: 2027,
      term: "Ganjil",
      active: true,
    },
    program: {
      id: programS3Id,
      code: "S3-DIKG",
      name: "Doktor Ilmu Kedokteran Gigi",
      level: "S3",
    },
    course: {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      code: "DIKG701",
      name: "Filsafat Ilmu",
    },
    dhk: "menunggu",
    dhun: "menunggu",
    completedKinds: 0,
    lastChangedAt: null,
  },
];

export const summaryCompletenessFixture: ArchiveCompleteness = {
  classCount: 3,
  dhkUploaded: 2,
  dhunUploaded: 1,
  completeClassCount: 1,
};

export const emptyCompletenessFixture: ArchiveCompleteness = {
  classCount: 0,
  dhkUploaded: 0,
  dhunUploaded: 0,
  completeClassCount: 0,
};
