// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { failure, success, type Result } from "@/modules/shared";
import { ClassArchiveScreen } from "./class-archive-screen";
import {
  createArchiveEntryFixture,
  createMinimalTestPdfBytes,
  primaryArchiveClass,
  stubArchivePdfCanvasContext,
} from "./class-archive-test-fixtures";
import type { ArchivePreviewContent, ClassArchivePreviewInput } from "./class-archive-types";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

describe("ClassArchiveScreen preview errors and recovery", () => {
  it("AC-AR-004.02 shows preview errors for pending delete, unavailable storage, or network rejections and retries loading the selected entry", async () => {
    const user = userEvent.setup();

    const pdfEntry = createArchiveEntryFixture({
      id: "61000000-0000-4000-8000-000000000005",
      kind: "dhk",
      fileName: "DHK_Gangguan.pdf",
      fileType: "application/pdf",
    });

    const onLoadPreview = vi
      .fn<(input: ClassArchivePreviewInput) => Promise<Result<ArchivePreviewContent>>>()
      .mockResolvedValueOnce(
        failure("ARCHIVE_DELETE_PENDING", "Penghapusan berkas arsip sedang diperiksa."),
      )
      .mockResolvedValueOnce(
        failure("STORAGE_UNAVAILABLE", "Berkas arsip tidak dapat dibuka. Coba lagi."),
      )
      .mockRejectedValueOnce(new Error("Connection reset"))
      .mockResolvedValueOnce(
        success({
          url: "blob:https://127.0.0.1/recovered-pdf",
          contentType: "application/pdf",
        }),
      );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[pdfEntry]}
        onLoadPreview={onLoadPreview}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Pratinjau DHK_Gangguan.pdf" }));

    const dialog = screen.getByRole("dialog");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Penghapusan berkas arsip sedang diperiksa.",
    );

    await user.click(within(dialog).getByRole("button", { name: "Coba lagi" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Berkas arsip tidak dapat dibuka. Coba lagi.",
    );

    await user.click(within(dialog).getByRole("button", { name: "Coba lagi" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Berkas arsip tidak dapat dibuka. Coba lagi.",
    );

    const pdfBytes = createMinimalTestPdfBytes("DHK Pulih");

    stubArchivePdfCanvasContext((implementation) => {
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(implementation);
    });

    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(
        async () =>
          new Response(new Uint8Array(pdfBytes), {
            status: 200,
            headers: { "Content-Type": "application/pdf" },
          }),
      ),
    );

    await user.click(within(dialog).getByRole("button", { name: "Coba lagi" }));

    const pageCanvas = await within(dialog).findByRole("img", {
      name: "Pratinjau PDF DHK_Gangguan.pdf, halaman 1",
    });

    expect(pageCanvas.tagName).toBe("CANVAS");
    expect(pageCanvas).toBeVisible();
    expect(onLoadPreview).toHaveBeenCalledTimes(4);
    expect(onLoadPreview).toHaveBeenNthCalledWith(4, {
      classId: primaryArchiveClass.id,
      archiveId: pdfEntry.id,
      fileType: "application/pdf",
    });
  });

  it("AC-AR-004.02 hides retry button on permanent NOT_FOUND preview failure", async () => {
    const user = userEvent.setup();

    const entry = createArchiveEntryFixture({
      id: "61000000-0000-4000-8000-000000000006",
      kind: "dhun",
      fileName: "DHUN_Hilang.png",
      fileType: "image/png",
    });

    const onLoadPreview = vi.fn<
      (input: ClassArchivePreviewInput) => Promise<Result<ArchivePreviewContent>>
    >(async () => failure("NOT_FOUND", "Kelas atau berkas arsip tidak ditemukan."));

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[entry]}
        onLoadPreview={onLoadPreview}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Pratinjau DHUN_Hilang.png" }));

    const dialog = screen.getByRole("dialog");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Kelas atau berkas arsip tidak ditemukan.",
    );
    expect(within(dialog).queryByRole("button", { name: "Coba lagi" })).toBeNull();
  });
});
