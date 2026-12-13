import type { AttendanceScan, LecturerAttendanceRow } from "@/modules/attendance";

export const attendanceClassId = "bcd15fab-903c-4a44-9d90-bef74919953c";

export const attendanceRows: LecturerAttendanceRow[] = [
  {
    lecturerId: "11111111-1111-4111-8111-111111111111",
    name: "drg. R. Aditya, Sp.KG",
    nip: "197808122003121002",
    roles: ["PJMK", "Pengampu"],
    total: null,
  },
  {
    lecturerId: "22222222-2222-4222-8222-222222222222",
    name: "drg. Siti Rahma, M.Kes",
    nip: "198204152008122001",
    roles: ["Pengampu"],
    total: 8,
  },
];

export function attendanceScan(overrides: Partial<AttendanceScan> = {}): AttendanceScan {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    classId: attendanceClassId,
    fileName: "daftar-hadir.pdf",
    fileSize: 1200,
    fileType: "application/pdf",
    uploadedBy: null,
    createdAt: "2026-12-13T04:00:00.000Z",
    ...overrides,
  };
}

export function attendancePdfFile(name = "scan.pdf"): File {
  return new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], name, {
    type: "application/pdf",
  });
}
