// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ArchiveMutation, DeleteArchiveInput, UUID } from "@/modules/archive/client";
import { success, type Result } from "@/modules/shared";
import {
  completedArchiveContractResult,
  createArchiveEntryFixture,
  createMinimalTestPdfBytes,
  primaryArchiveClass,
  stubArchivePdfCanvasContext,
} from "./class-archive-test-fixtures";
import type { ClassArchiveSnapshot } from "./class-archive-types";
import { ClassArchiveWiredScreen } from "./class-archive-wired-screen";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

describe("ClassArchiveWiredScreen", () => {
  it("AC-AR-003.04 AC-AR-004.01 AC-AR-004.02 AC-AR-004.04 wires preview loading via HTTP endpoint and entry deletion via Server Action", async () => {
    const user = userEvent.setup();

    const dhkV1 = createArchiveEntryFixture({
      id: "71000000-0000-4000-8000-000000000001",
      kind: "dhk",
      fileName: "DHK_v1.pdf",
      createdAt: "2026-12-01T08:00:00.000Z",
    });

    const dhkV2 = createArchiveEntryFixture({
      id: "71000000-0000-4000-8000-000000000002",
      kind: "dhk",
      fileName: "DHK_v2.pdf",
      createdAt: "2026-12-02T08:00:00.000Z",
    });

    const pdfBytes = createMinimalTestPdfBytes("DHK Arsip Versi 1");

    stubArchivePdfCanvasContext((implementation) => {
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(implementation);
    });

    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(new Uint8Array(pdfBytes), {
          status: 200,
          headers: { "Content-Type": "application/pdf" },
        }),
    );

    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:https://127.0.0.1/wired-pdf");
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const checkOperationAction = vi.fn<(requestId: UUID) => Promise<Result<ArchiveMutation>>>(
      async (requestId) => completedArchiveContractResult(requestId),
    );

    const refreshHistoryAction = vi
      .fn<() => Promise<Result<ClassArchiveSnapshot>>>()
      .mockResolvedValueOnce(
        success({ entries: [dhkV2], lastChangedAt: "2026-12-09T02:00:00.000Z" }),
      )
      .mockResolvedValueOnce(success({ entries: [], lastChangedAt: "2026-12-09T03:00:00.000Z" }));

    const removeArchiveAction = vi
      .fn<(input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>>()
      .mockResolvedValueOnce(completedArchiveContractResult(dhkV1.id))
      .mockResolvedValueOnce(completedArchiveContractResult(dhkV2.id));

    render(
      <ClassArchiveWiredScreen
        checkOperationAction={checkOperationAction}
        classItem={primaryArchiveClass}
        initialEntries={[dhkV2, dhkV1]}
        initialLastChangedAt="2026-12-02T08:00:00.000Z"
        refreshHistoryAction={refreshHistoryAction}
        removeArchiveAction={removeArchiveAction}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Pratinjau DHK_v1.pdf" }));

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/classes/${primaryArchiveClass.id}/archives/${dhkV1.id}/preview`,
      { cache: "no-store", credentials: "same-origin" },
    );

    const previewDialog = await screen.findByRole("dialog");

    const pageCanvas = await within(previewDialog).findByRole("img", {
      name: "Pratinjau PDF DHK_v1.pdf, halaman 1",
    });

    expect(pageCanvas.tagName).toBe("CANVAS");
    expect(pageCanvas).toBeVisible();

    await user.click(within(previewDialog).getByRole("button", { name: "Tutup" }));
    expect(revokeSpy).toHaveBeenCalledWith("blob:https://127.0.0.1/wired-pdf");

    await user.click(screen.getByRole("button", { name: "Hapus DHK_v1.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(removeArchiveAction).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        classId: primaryArchiveClass.id,
        archiveId: dhkV1.id,
      }),
    );

    const statusRegion = screen.getByRole("region", { name: "Status arsip kelas" });
    expect(await within(statusRegion).findByTestId("archive-status-dhk")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent(
      "09 Des 2026, 09.00",
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_v2.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(await within(statusRegion).findByTestId("archive-status-dhk")).toHaveTextContent(
      "Menunggu",
    );
    expect(within(statusRegion).getByTestId("archive-completeness")).toHaveTextContent("0/2");
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent(
      "09 Des 2026, 10.00",
    );
  });
});
