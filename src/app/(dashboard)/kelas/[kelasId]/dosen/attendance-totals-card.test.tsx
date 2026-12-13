// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LecturerAttendanceEntry } from "@/modules/attendance";
import { success } from "@/modules/shared";
import { AttendanceSection } from "./attendance-section";
import { attendanceClassId, attendanceRows } from "./attendance-test-fixtures";
import type { AttendanceTotalsHandler } from "./attendance-types";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("AttendanceSection totals", () => {
  it("AC-UI-001.13 merges roles, saves blanks as null, and accepts 0 and 17", async () => {
    const user = userEvent.setup();
    let saved: LecturerAttendanceEntry[] | null = null;

    render(
      <AttendanceSection
        classId={attendanceClassId}
        data={{ scans: [], rows: attendanceRows }}
        onSaveTotals={async (entries) => {
          saved = entries;

          return success({ savedCount: entries.length });
        }}
      />,
    );

    expect(screen.getByText("PJMK, Pengampu")).toBeVisible();

    const first = screen.getByLabelText("Jumlah hadir drg. R. Aditya, Sp.KG");
    const second = screen.getByLabelText("Jumlah hadir drg. Siti Rahma, M.Kes");

    await user.clear(first);
    await user.type(first, "0");
    await user.clear(second);
    await user.type(second, "17");
    await user.click(screen.getByRole("button", { name: "Simpan jumlah hadir" }));

    await waitFor(() => expect(saved).not.toBeNull());
    expect(saved).toEqual([
      { lecturerId: attendanceRows[0]?.lecturerId, total: 0 },
      { lecturerId: attendanceRows[1]?.lecturerId, total: 17 },
    ]);
    expect(await screen.findByRole("status")).toHaveTextContent("Jumlah hadir tersimpan.");

    await user.clear(second);
    await user.click(screen.getByRole("button", { name: "Simpan jumlah hadir" }));

    await waitFor(() =>
      expect(saved).toEqual([
        { lecturerId: attendanceRows[0]?.lecturerId, total: 0 },
        { lecturerId: attendanceRows[1]?.lecturerId, total: null },
      ]),
    );
  });

  it("AC-UI-001.13 rejects negative and fractional totals", async () => {
    const user = userEvent.setup();
    const save = vi.fn<AttendanceTotalsHandler>();

    render(
      <AttendanceSection
        classId={attendanceClassId}
        data={{ scans: [], rows: [attendanceRows[0]!] }}
        onSaveTotals={save}
      />,
    );

    const input = screen.getByLabelText("Jumlah hadir drg. R. Aditya, Sp.KG");

    await user.type(input, "-1");
    await user.click(screen.getByRole("button", { name: "Simpan jumlah hadir" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Masukkan bilangan bulat mulai dari 0.");

    await user.clear(input);
    await user.type(input, "2.5");
    await user.click(screen.getByRole("button", { name: "Simpan jumlah hadir" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Masukkan bilangan bulat mulai dari 0.");
    expect(save).not.toHaveBeenCalled();
  });

  it("AC-UI-001.13 keeps the recap visible when the save is refused", async () => {
    const user = userEvent.setup();

    render(
      <AttendanceSection
        classId={attendanceClassId}
        data={{ scans: [], rows: [attendanceRows[1]!] }}
        onSaveTotals={async () => ({
          ok: false,
          error: { code: "INVALID_LECTURER", message: "Dosen tidak terdaftar pada kelas ini." },
        })}
      />,
    );

    await user.clear(screen.getByLabelText("Jumlah hadir drg. Siti Rahma, M.Kes"));
    await user.type(screen.getByLabelText("Jumlah hadir drg. Siti Rahma, M.Kes"), "4");
    await user.click(screen.getByRole("button", { name: "Simpan jumlah hadir" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Dosen tidak terdaftar pada kelas ini.",
    );
    expect(screen.getByLabelText("Jumlah hadir drg. Siti Rahma, M.Kes")).toHaveValue(4);
  });
});
