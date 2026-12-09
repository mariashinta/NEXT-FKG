// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { success, type Result } from "@/modules/shared";
import { ClassArchiveScreen } from "./class-archive-screen";
import type { ArchivePreviewContent, ClassArchivePreviewInput } from "./class-archive-types";
import {
  createArchiveEntryFixture,
  createMinimalTestPdfBytes,
  mixedClassArchiveEntries,
  primaryArchiveClass,
  stubArchivePdfCanvasContext,
} from "./class-archive-test-fixtures";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

describe("ClassArchiveScreen entry preview and actions", () => {
  it("AC-AR-004.01 shows Pratinjau and Hapus actions per class entry when adapters are supplied and hides them in read-only mode", () => {
    const readOnly = render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={mixedClassArchiveEntries}
      />,
    );

    const readOnlyTable = screen.getByRole("table", { name: "Riwayat dokumen terunggah" });

    expect(within(readOnlyTable).queryByRole("columnheader", { name: "Aksi" })).toBeNull();
    expect(within(readOnlyTable).queryByRole("button", { name: /^Pratinjau/ })).toBeNull();
    expect(within(readOnlyTable).queryByRole("button", { name: /^Hapus/ })).toBeNull();

    readOnly.unmount();

    const onLoadPreview = vi.fn<
      (input: ClassArchivePreviewInput) => Promise<Result<ArchivePreviewContent>>
    >(async () => success({ url: "blob:preview-1", contentType: "application/pdf" }));

    const onRemove = vi.fn<() => Promise<Result<{ status: "completed"; archiveId: string }>>>(
      async () => success({ status: "completed", archiveId: mixedClassArchiveEntries[0].id }),
    );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={mixedClassArchiveEntries}
        onLoadPreview={onLoadPreview}
        onRemove={onRemove}
      />,
    );

    const table = screen.getByRole("table", { name: "Riwayat dokumen terunggah" });

    expect(within(table).getByRole("columnheader", { name: "Aksi" })).toBeVisible();

    const rows = within(table).getAllByRole("row").slice(1);

    expect(rows).toHaveLength(5);

    const expectedFiles = [
      "DHUN_Revisi_B.jpg",
      "DHUN_Revisi_A.jpg",
      "DHK_Revisi.pdf",
      "DHUN_Pertama.png",
      "DHK_Pertama.pdf",
    ];

    for (const [index, fileName] of expectedFiles.entries()) {
      const row = rows[index];

      if (!row) throw new Error(`Missing history row ${index}.`);

      expect(within(row).getByRole("button", { name: `Pratinjau ${fileName}` })).toBeEnabled();
      expect(within(row).getByRole("button", { name: `Hapus ${fileName}` })).toBeEnabled();
    }
  });

  it("AC-AR-004.02 loads PDF preview for the selected entry, shows loading and identity metadata, renders PDF pages, and revokes preview URL on close", async () => {
    const user = userEvent.setup();

    const pdfEntry = createArchiveEntryFixture({
      id: "61000000-0000-4000-8000-000000000001",
      kind: "dhk",
      fileName: "DHK_Pratinjau.pdf",
      fileSize: 145_200,
      fileType: "application/pdf",
      createdAt: "2026-12-03T10:00:00.000Z",
    });

    const otherPdfEntry = createArchiveEntryFixture({
      id: "61000000-0000-4000-8000-000000000002",
      kind: "dhun",
      fileName: "DHUN_Lain.pdf",
      fileSize: 90_000,
      fileType: "application/pdf",
      createdAt: "2026-12-04T10:00:00.000Z",
    });

    let resolvePreview: ((value: Result<ArchivePreviewContent>) => void) | undefined;
    const revokePdf = vi.fn<() => void>();

    const onLoadPreview = vi.fn<
      (input: ClassArchivePreviewInput) => Promise<Result<ArchivePreviewContent>>
    >(
      () =>
        new Promise((resolve) => {
          resolvePreview = resolve;
        }),
    );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[otherPdfEntry, pdfEntry]}
        onLoadPreview={onLoadPreview}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Pratinjau DHK_Pratinjau.pdf" }));

    expect(onLoadPreview).toHaveBeenCalledTimes(1);
    expect(onLoadPreview).toHaveBeenCalledWith({
      classId: primaryArchiveClass.id,
      archiveId: pdfEntry.id,
      fileType: "application/pdf",
    });

    const dialog = screen.getByRole("dialog");

    expect(dialog).toHaveTextContent(`Pratinjau DHK · ${primaryArchiveClass.name}`);
    expect(dialog).toHaveTextContent("DHK_Pratinjau.pdf");
    expect(dialog).toHaveTextContent("03 Des 2026, 17.00");
    expect(dialog).toHaveTextContent("142 KB");
    expect(within(dialog).getByRole("status")).toHaveTextContent("Memuat pratinjau dokumen...");

    const pdfBytes = createMinimalTestPdfBytes("DHK Pratinjau");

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

    resolvePreview?.(
      success({
        url: "blob:https://127.0.0.1/pdf-preview-1",
        contentType: "application/pdf",
        revoke: revokePdf,
      }),
    );

    const pageCanvas = await within(dialog).findByRole("img", {
      name: "Pratinjau PDF DHK_Pratinjau.pdf, halaman 1",
    });

    expect(pageCanvas.tagName).toBe("CANVAS");
    expect(pageCanvas).toBeVisible();
    expect(within(dialog).queryByAltText(/Pratinjau gambar/)).toBeNull();
    expect(revokePdf).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Tutup" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(revokePdf).toHaveBeenCalledTimes(1);
  });

  it("AC-AR-004.02 renders image preview for JPEG/PNG entries and revokes stale async preview results if closed before loading completes", async () => {
    const user = userEvent.setup();

    const jpegEntry = createArchiveEntryFixture({
      id: "61000000-0000-4000-8000-000000000003",
      kind: "dhun",
      fileName: "DHUN_Scan.jpg",
      fileSize: 88_400,
      fileType: "image/jpeg",
    });

    const pngEntry = createArchiveEntryFixture({
      id: "61000000-0000-4000-8000-000000000004",
      kind: "dhk",
      fileName: "DHK_Scan.png",
      fileSize: 64_000,
      fileType: "image/png",
      createdAt: "2026-12-04T08:00:00.000Z",
    });

    let resolveStale: ((value: Result<ArchivePreviewContent>) => void) | undefined;
    const revokeJpeg = vi.fn<() => void>();
    const revokeStale = vi.fn<() => void>();

    const onLoadPreview = vi
      .fn<(input: ClassArchivePreviewInput) => Promise<Result<ArchivePreviewContent>>>()
      .mockResolvedValueOnce(
        success({
          url: "blob:https://127.0.0.1/jpeg-preview",
          contentType: "image/jpeg",
          revoke: revokeJpeg,
        }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveStale = resolve;
          }),
      );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[pngEntry, jpegEntry]}
        onLoadPreview={onLoadPreview}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Pratinjau DHUN_Scan.jpg" }));

    const dialog = screen.getByRole("dialog");

    const image = await within(dialog).findByRole("img", {
      name: "Pratinjau gambar DHUN_Scan.jpg",
    });

    expect(image).toHaveAttribute("src", "blob:https://127.0.0.1/jpeg-preview");
    expect(within(dialog).queryByTitle(/Pratinjau PDF/)).toBeNull();

    await user.click(within(dialog).getByRole("button", { name: "Tutup pratinjau" }));
    expect(revokeJpeg).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Pratinjau DHK_Scan.png" }));
    const staleDialog = screen.getByRole("dialog");
    await user.click(within(staleDialog).getByRole("button", { name: "Tutup" }));

    resolveStale?.(
      success({
        url: "blob:https://127.0.0.1/stale-png",
        contentType: "image/png",
        revoke: revokeStale,
      }),
    );

    await Promise.resolve();

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(revokeStale).toHaveBeenCalledTimes(1);
  });
});
