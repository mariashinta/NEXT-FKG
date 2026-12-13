// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArchiveSummaryScreen } from "./archive-summary-screen";
import ArchiveVerificationLoading from "./loading";
import {
  emptyCompletenessFixture,
  inactiveSemesterId,
  programS2Id,
  summaryCompletenessFixture,
  summaryProgramsFixture,
  summaryRowsFixture,
  summarySemestersFixture,
} from "./archive-summary-test-fixtures";

const unavailableSemesterId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const unavailableProgramId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

describe("Archive summary filters, states, and export", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("AC-AR-005.01 preserves semester and program filter selections including inactive and unavailable values", () => {
    render(
      <ArchiveSummaryScreen
        completeness={emptyCompletenessFixture}
        filters={{ semesterId: inactiveSemesterId, programId: programS2Id }}
        programs={summaryProgramsFixture}
        rows={[]}
        semesters={summarySemestersFixture}
      />,
    );

    const filterForm = screen.getByRole("form", { name: "Penyaring arsip" });
    const semesterSelect = within(filterForm).getByLabelText("Filter semester");
    const programSelect = within(filterForm).getByLabelText("Filter Program Studi");

    expect(filterForm).toHaveAttribute("method", "get");
    expect(filterForm).toHaveAttribute("action", "/arsip/verifikasi");
    expect(semesterSelect).toHaveAttribute("name", "semesterId");
    expect(programSelect).toHaveAttribute("name", "programId");
    expect(semesterSelect).toHaveValue(inactiveSemesterId);
    expect(programSelect).toHaveValue(programS2Id);
    expect(
      within(semesterSelect).getByRole("option", { name: "Genap 2025/2026 (nonaktif)" }),
    ).toBeInTheDocument();
    expect(within(filterForm).getByRole("link", { name: "Reset filter" })).toHaveAttribute(
      "href",
      "/arsip/verifikasi",
    );

    cleanup();

    render(
      <ArchiveSummaryScreen
        completeness={emptyCompletenessFixture}
        filters={{ semesterId: unavailableSemesterId, programId: unavailableProgramId }}
        programs={summaryProgramsFixture}
        rows={[]}
        semesters={summarySemestersFixture}
      />,
    );

    expect(screen.getByLabelText("Filter semester")).toHaveValue(unavailableSemesterId);
    expect(
      within(screen.getByLabelText("Filter semester")).getByRole("option", {
        name: "Semester tidak tersedia",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Filter Program Studi")).toHaveValue(unavailableProgramId);
    expect(
      within(screen.getByLabelText("Filter Program Studi")).getByRole("option", {
        name: "Program Studi tidak tersedia",
      }),
    ).toBeInTheDocument();
  });

  it("AC-AR-005.05 distinguishes unfiltered empty state, filtered empty state, and summary load errors", () => {
    const { rerender } = render(
      <ArchiveSummaryScreen
        completeness={emptyCompletenessFixture}
        filters={{}}
        programs={summaryProgramsFixture}
        rows={[]}
        semesters={summarySemestersFixture}
      />,
    );

    expect(screen.getByText("Belum ada kelas untuk diarsipkan.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Ekspor rekap CSV" })).toBeEnabled();

    rerender(
      <ArchiveSummaryScreen
        completeness={emptyCompletenessFixture}
        filters={{ semesterId: inactiveSemesterId }}
        programs={summaryProgramsFixture}
        rows={[]}
        semesters={summarySemestersFixture}
      />,
    );

    expect(screen.getByText("Tidak ada kelas yang cocok dengan filter.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Ekspor rekap CSV" })).toBeEnabled();

    rerender(
      <ArchiveSummaryScreen
        completeness={summaryCompletenessFixture}
        filters={{ semesterId: inactiveSemesterId }}
        loadError="Rekap arsip belum dapat dimuat. Coba lagi."
        optionsError="Daftar semester belum dapat dimuat."
        programs={summaryProgramsFixture}
        rows={[]}
        semesters={summarySemestersFixture}
      />,
    );

    const alerts = screen.getAllByRole("alert");

    expect(alerts[0]).toHaveTextContent("Daftar semester belum dapat dimuat.");
    expect(alerts[1]).toHaveTextContent("Rekap arsip belum dapat dimuat. Coba lagi.");
    expect(screen.queryByText("Tidak ada kelas yang cocok dengan filter.")).toBeNull();
    expect(screen.getByTestId("archive-summary-total")).toHaveTextContent("—");
    expect(screen.getByRole("button", { name: "Ekspor rekap CSV" })).toBeDisabled();
  });

  it("AC-AR-005.04 AC-AR-005.05 exports scoped CSV rekap through fetchArchiveSummaryExport and recovers on retry", async () => {
    const user = userEvent.setup();

    const csvContent = "Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n";

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: "DEPENDENCY_UNAVAILABLE", message: "Ekspor rekap arsip gagal." },
          }),
          { status: 503, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(csvContent, {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="rekap-s2.csv"',
          },
        }),
      );

    vi.stubGlobal("fetch", fetchMock);

    const createObjectUrlSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:https://127.0.0.1/export-rekap");

    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    render(
      <ArchiveSummaryScreen
        completeness={emptyCompletenessFixture}
        filters={{ semesterId: inactiveSemesterId, programId: programS2Id }}
        programs={summaryProgramsFixture}
        rows={summaryRowsFixture.slice(0, 1)}
        semesters={summarySemestersFixture}
      />,
    );

    const exportButton = screen.getByRole("button", { name: "Ekspor rekap CSV" });
    const expectedUrl = `/api/archive/summary/export?semesterId=${inactiveSemesterId}&programId=${programS2Id}`;

    await user.click(exportButton);

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Ekspor rekap arsip gagal."),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(1, expectedUrl, {
      cache: "no-store",
      credentials: "same-origin",
    });

    await user.click(exportButton);

    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(fetchMock).toHaveBeenNthCalledWith(2, expectedUrl, {
      cache: "no-store",
      credentials: "same-origin",
    });
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it("announces loading while the archive summary route is pending", () => {
    render(<ArchiveVerificationLoading />);

    expect(screen.getByRole("heading", { name: "Arsip Digital" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Memuat ringkasan arsip kelas");
  });

  it("AC-UI-001.11 preserves search and status filters, scopes reset link, and passes view filters to CSV export", async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response("Semester,Program Studi,Kelas,Status DHK,Status DHUN,Kelengkapan\n", {
        status: 200,
        headers: { "Content-Type": "text/csv; charset=utf-8" },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:https://127.0.0.1/export-filtered");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);

    render(
      <ArchiveSummaryScreen
        completeness={summaryCompletenessFixture}
        filters={{
          semesterId: inactiveSemesterId,
          search: "biostatistika",
          status: "dhk-uploaded",
        }}
        programs={summaryProgramsFixture}
        rows={summaryRowsFixture.slice(1, 2)}
        semesters={summarySemestersFixture}
      />,
    );

    const filterForm = screen.getByRole("form", { name: "Penyaring arsip" });

    const searchInput = within(filterForm).getByRole("searchbox", {
      name: "Cari kelas atau mata kuliah",
    });

    const statusSelect = within(filterForm).getByLabelText("Filter status arsip");

    expect(searchInput).toHaveValue("biostatistika");
    expect(statusSelect).toHaveValue("dhk-uploaded");
    expect(within(filterForm).getByText("Status terpilih: DHK sudah unggah")).toBeVisible();
    expect(
      within(filterForm).getByRole("link", { name: "Hapus pencarian dan status" }),
    ).toHaveAttribute("href", `/arsip/verifikasi?semesterId=${inactiveSemesterId}`);

    await user.click(screen.getByRole("button", { name: "Ekspor rekap CSV" }));

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/archive/summary/export?semesterId=${inactiveSemesterId}&search=biostatistika&status=dhk-uploaded`,
      { cache: "no-store", credentials: "same-origin" },
    );
  });
});
