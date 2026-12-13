// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { success } from "@/modules/shared";
import { printScan, type PrintTab } from "./attendance-print";
import { AttendanceSection } from "./attendance-section";
import { attendanceClassId, attendancePdfFile, attendanceScan } from "./attendance-test-fixtures";
import type { AttendanceUploadHandler } from "./attendance-types";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("AttendanceSection", () => {
  it("AC-UI-001.13 places the attendance card above the totals card", () => {
    render(
      <AttendanceSection
        classId={attendanceClassId}
        data={{ scans: [], rows: [] }}
        onSaveTotals={async () => success({ savedCount: 0 })}
      />,
    );

    const scanHeading = screen.getByRole("heading", { name: "Daftar Hadir Dosen Mengajar" });
    const totalsHeading = screen.getByRole("heading", { name: "Jumlah kehadiran dosen" });

    expect(
      scanHeading.compareDocumentPosition(totalsHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText("Belum ada scan untuk kelas ini.")).toBeVisible();
    expect(screen.getByText("Belum ada dosen pada kelas ini.")).toBeVisible();
    expect(screen.getByText("PDF, JPG, JPEG, atau PNG · maksimal 5 MB")).toBeVisible();
  });

  it("AC-UI-001.13 keeps the upload button in the same row as the file input", () => {
    render(
      <AttendanceSection
        classId={attendanceClassId}
        data={{ scans: [], rows: [] }}
        onSaveTotals={async () => success({ savedCount: 0 })}
      />,
    );

    const input = screen.getByLabelText("Unggah scan daftar hadir");
    const button = screen.getByRole("button", { name: "Unggah scan" });

    expect(input.parentElement).toBe(button.parentElement);
  });

  it("AC-UI-001.13 stores two valid scans in the same class history", async () => {
    const user = userEvent.setup();
    const uploads: string[] = [];
    let sequence = 0;

    render(
      <AttendanceSection
        classId={attendanceClassId}
        data={{ scans: [], rows: [] }}
        onSaveTotals={async () => success({ savedCount: 0 })}
        onUploadScan={async (file) => {
          uploads.push(file.name);
          sequence += 1;

          return success(attendanceScan({ id: `scan-${sequence}`, fileName: file.name }));
        }}
      />,
    );

    const input = screen.getByLabelText("Unggah scan daftar hadir");

    await user.upload(input, attendancePdfFile("scan-1.pdf"));
    await user.click(screen.getByRole("button", { name: "Unggah scan" }));
    await waitFor(() => expect(screen.getByText("scan-1.pdf")).toBeVisible());

    await user.upload(input, attendancePdfFile("scan-2.pdf"));
    await user.click(screen.getByRole("button", { name: "Unggah scan" }));
    await waitFor(() => expect(screen.getByText("scan-2.pdf")).toBeVisible());

    expect(uploads).toEqual(["scan-1.pdf", "scan-2.pdf"]);
    expect(screen.queryByText("Belum ada scan untuk kelas ini.")).toBeNull();
  });

  it("AC-UI-001.13 shows the upload failure and keeps the empty state", async () => {
    const user = userEvent.setup();

    render(
      <AttendanceSection
        classId={attendanceClassId}
        data={{ scans: [], rows: [] }}
        onSaveTotals={async () => success({ savedCount: 0 })}
        onUploadScan={async () => ({
          ok: false,
          error: { code: "STORAGE_UNAVAILABLE", message: "Penyimpanan scan belum tersedia." },
        })}
      />,
    );

    await user.upload(
      screen.getByLabelText("Unggah scan daftar hadir"),
      attendancePdfFile("scan.pdf"),
    );
    await user.click(screen.getByRole("button", { name: "Unggah scan" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan scan belum tersedia.");
    expect(screen.getByText("Belum ada scan untuk kelas ini.")).toBeVisible();
  });

  it("AC-UI-001.13 refuses a format outside PDF, JPG, JPEG, and PNG", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const upload = vi.fn<AttendanceUploadHandler>();

    render(
      <AttendanceSection
        classId={attendanceClassId}
        data={{ scans: [], rows: [] }}
        onSaveTotals={async () => success({ savedCount: 0 })}
        onUploadScan={upload}
      />,
    );

    await user.upload(
      screen.getByLabelText("Unggah scan daftar hadir"),
      new File(["x"], "scan.txt", { type: "text/plain" }),
    );
    await user.click(screen.getByRole("button", { name: "Unggah scan" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Gunakan PDF, JPG, JPEG, atau PNG hingga 5 MB.",
    );
    expect(upload).not.toHaveBeenCalled();
  });

  it("AC-UI-001.13 previews the selected scan in a dialog", async () => {
    const user = userEvent.setup();
    const image = attendanceScan({ fileName: "daftar-hadir.png", fileType: "image/png" });

    render(
      <AttendanceSection
        classId={attendanceClassId}
        data={{ scans: [image], rows: [] }}
        onSaveTotals={async () => success({ savedCount: 0 })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Pratinjau daftar-hadir.png" }));

    const dialog = screen.getByRole("dialog", { name: "Pratinjau daftar-hadir.png" });

    expect(dialog).toBeVisible();
    expect(within(dialog).getByRole("img", { name: "Pratinjau daftar-hadir.png" })).toHaveAttribute(
      "src",
      `/api/classes/${attendanceClassId}/attendance-scans/${image.id}/preview`,
    );

    await user.click(within(dialog).getByRole("button", { name: "Tutup" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("AC-UI-001.13 opens the selected scan in a tab for printing", async () => {
    const user = userEvent.setup();
    const opened: string[] = [];

    vi.spyOn(window, "open").mockImplementation((url) => {
      opened.push(String(url));

      return null;
    });

    render(
      <AttendanceSection
        classId={attendanceClassId}
        data={{ scans: [attendanceScan()], rows: [] }}
        onSaveTotals={async () => success({ savedCount: 0 })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Cetak daftar-hadir.pdf" }));

    expect(opened).toEqual([
      `/api/classes/${attendanceClassId}/attendance-scans/${attendanceScan().id}/preview?disposition=print`,
    ]);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Izinkan pop-up untuk mencetak berkas ini.",
    );
  });

  it("AC-UI-001.13 sends a loaded scan tab to the browser print dialog", () => {
    const print = vi.fn<() => void>();

    const tab: PrintTab = {
      opener: window,
      print,
      addEventListener: (_type, listener) => listener(),
    };

    printScan(
      attendanceClassId,
      attendanceScan(),
      () => undefined,
      () => tab,
    );

    expect(print).toHaveBeenCalledTimes(1);
    expect(tab.opener).toBeNull();
  });
});
