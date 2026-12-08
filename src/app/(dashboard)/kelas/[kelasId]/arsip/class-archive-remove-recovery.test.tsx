// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
  type ArchiveMutation,
  type DeleteArchiveInput,
  type UUID,
} from "@/modules/archive/client";
import { failure, success, type Result } from "@/modules/shared";
import { ClassArchiveScreen } from "./class-archive-screen";
import {
  completedArchiveContractResult,
  createArchiveEntryFixture,
  failedArchiveContractResult,
  pendingArchiveContractResult,
  primaryArchiveClass,
} from "./class-archive-test-fixtures";
import type {
  ArchivePreviewContent,
  ClassArchivePreviewInput,
  ClassArchiveSnapshot,
} from "./class-archive-types";

afterEach(cleanup);

describe("ClassArchiveScreen removal failures and pending recovery", () => {
  it("AC-AR-004.04 keeps entry and Sudah Unggah while delete is pending, isolates other entries, and reconciles via Periksa status penghapusan", async () => {
    const user = userEvent.setup();

    const pendingEntry = createArchiveEntryFixture({
      id: "63000000-0000-4000-8000-000000000001",
      kind: "dhk",
      fileName: "DHK_Pending.pdf",
      createdAt: "2026-12-01T08:00:00.000Z",
    });

    const siblingEntry = createArchiveEntryFixture({
      id: "63000000-0000-4000-8000-000000000002",
      kind: "dhun",
      fileName: "DHUN_Aman.png",
      createdAt: "2026-12-02T08:00:00.000Z",
    });

    const onLoadPreview = vi.fn<
      (input: ClassArchivePreviewInput) => Promise<Result<ArchivePreviewContent>>
    >(async () => success({ url: "blob:https://127.0.0.1/sibling", contentType: "image/png" }));

    const onRemove = vi.fn<(input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>>(
      async (input) => pendingArchiveContractResult(input.requestId),
    );

    const checkedIds: string[] = [];

    const onCheckOperation = vi.fn<(requestId: UUID) => Promise<Result<ArchiveMutation>>>(
      async (requestId) => {
        checkedIds.push(requestId);

        if (checkedIds.length === 1) {
          return pendingArchiveContractResult(requestId);
        }

        return completedArchiveContractResult(pendingEntry.id);
      },
    );

    const onRefreshHistory = vi.fn<() => Promise<Result<ClassArchiveSnapshot>>>(async () =>
      success({
        entries: [siblingEntry],
        lastChangedAt: "2026-12-08T04:00:00.000Z",
      }),
    );

    const { unmount } = render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[siblingEntry, pendingEntry]}
        initialLastChangedAt="2026-12-02T08:00:00.000Z"
        onCheckOperation={onCheckOperation}
        onLoadPreview={onLoadPreview}
        onRefreshHistory={onRefreshHistory}
        onRemove={onRemove}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_Pending.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    const sentRequestId = onRemove.mock.calls[0]?.[0]?.requestId;

    if (!sentRequestId) throw new Error("Expected requestId in delete call.");

    const historySection = screen.getByRole("region", { name: "Riwayat dokumen terunggah" });
    const pendingBanner = await within(historySection).findByRole("status");

    expect(pendingBanner).toHaveTextContent(/menunggu konfirmasi penyimpanan/i);
    expect(pendingBanner).toHaveTextContent("DHK_Pending.pdf");
    expect(pendingBanner).toHaveTextContent(sentRequestId);

    const statusRegion = screen.getByRole("region", { name: "Status arsip kelas" });

    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent(
      "02 Des 2026, 15.00",
    );
    expect(screen.getByRole("button", { name: "Pratinjau DHK_Pending.pdf" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Hapus DHK_Pending.pdf" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pratinjau DHUN_Aman.png" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Hapus DHUN_Aman.png" })).toBeEnabled();

    await user.click(
      within(historySection).getByRole("button", { name: "Periksa status penghapusan" }),
    );

    expect(onCheckOperation).toHaveBeenCalledTimes(1);
    expect(await within(historySection).findByRole("status")).toHaveTextContent(
      /masih dalam proses verifikasi/i,
    );
    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent(
      "Sudah Unggah",
    );

    await user.click(
      within(historySection).getByRole("button", { name: "Periksa status penghapusan" }),
    );

    expect(onCheckOperation).toHaveBeenCalledTimes(2);
    expect(checkedIds).toEqual([sentRequestId, sentRequestId]);
    expect(onRefreshHistory).toHaveBeenCalledTimes(1);
    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent(
      "08 Des 2026, 11.00",
    );
    expect(screen.queryByText("DHK_Pending.pdf")).toBeNull();

    unmount();

    const onFailedCheck = vi.fn<(requestId: UUID) => Promise<Result<ArchiveMutation>>>(async () =>
      failedArchiveContractResult(
        "STORAGE_UNAVAILABLE",
        ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
      ),
    );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[pendingEntry]}
        onCheckOperation={onFailedCheck}
        onLoadPreview={onLoadPreview}
        onRemove={onRemove}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_Pending.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    await user.click(await screen.findByRole("button", { name: "Periksa status penghapusan" }));

    const failureAlert = await screen.findByRole("alert");

    expect(failureAlert).toHaveTextContent(ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE);
    expect(
      within(screen.getByRole("region", { name: "Status arsip kelas" })).getByTestId(
        "archive-status-dhk",
      ),
    ).toHaveTextContent("Sudah Unggah");
    expect(screen.getByRole("button", { name: "Pratinjau DHK_Pending.pdf" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Hapus DHK_Pending.pdf" })).toBeEnabled();
  });

  it("AC-AR-004.04 reuses requestId when retrying after uncertain rejection, uses a fresh requestId after definitive failed or entry change, and keeps entry and preview accessible", async () => {
    const user = userEvent.setup();

    const firstEntry = createArchiveEntryFixture({
      id: "63000000-0000-4000-8000-000000000003",
      kind: "dhk",
      fileName: "DHK_Gagal_A.pdf",
      createdAt: "2026-12-01T08:00:00.000Z",
    });

    const secondEntry = createArchiveEntryFixture({
      id: "63000000-0000-4000-8000-000000000004",
      kind: "dhun",
      fileName: "DHUN_Gagal_B.png",
      createdAt: "2026-12-02T08:00:00.000Z",
    });

    const onLoadPreview = vi.fn<
      (input: ClassArchivePreviewInput) => Promise<Result<ArchivePreviewContent>>
    >(async () =>
      success({ url: "blob:https://127.0.0.1/still-readable", contentType: "application/pdf" }),
    );

    const onRemove = vi
      .fn<(input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>>()
      .mockResolvedValueOnce(
        failedArchiveContractResult(
          "STORAGE_UNAVAILABLE",
          ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
        ),
      )
      .mockRejectedValueOnce(new Error("Connection reset"))
      .mockResolvedValueOnce(completedArchiveContractResult(firstEntry.id))
      .mockResolvedValueOnce(
        failure("CONFLICT", "Penghapusan berkas arsip ini sedang berlangsung."),
      );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[secondEntry, firstEntry]}
        onLoadPreview={onLoadPreview}
        onRemove={onRemove}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_Gagal_A.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
    );
    expect(screen.getByRole("button", { name: "Pratinjau DHK_Gagal_A.pdf" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Hapus DHK_Gagal_A.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      ARCHIVE_DELETE_STORAGE_UNAVAILABLE_MESSAGE,
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_Gagal_A.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Dokumen DHK (DHK_Gagal_A.pdf) berhasil dihapus.",
    );
    expect(screen.queryByText("DHK_Gagal_A.pdf")).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "Status arsip kelas" })).getByTestId(
        "archive-status-dhk",
      ),
    ).toHaveTextContent("Menunggu");

    const requestIds = onRemove.mock.calls.map((call) => call[0]?.requestId);

    expect(requestIds[1]).not.toBe(requestIds[0]);
    expect(requestIds[2]).toBe(requestIds[1]);

    await user.click(screen.getByRole("button", { name: "Hapus DHUN_Gagal_B.png" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Penghapusan berkas arsip ini sedang berlangsung.",
    );
    expect(
      within(screen.getByRole("region", { name: "Status arsip kelas" })).getByTestId(
        "archive-status-dhun",
      ),
    ).toHaveTextContent("Sudah Unggah");
  });
});
