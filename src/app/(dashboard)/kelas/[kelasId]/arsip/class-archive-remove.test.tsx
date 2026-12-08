// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ArchiveMutation, DeleteArchiveInput } from "@/modules/archive/client";
import { success, type Result } from "@/modules/shared";
import { ClassArchiveScreen } from "./class-archive-screen";
import {
  completedArchiveContractResult,
  createArchiveEntryFixture,
  primaryArchiveClass,
} from "./class-archive-test-fixtures";
import type { ClassArchiveSnapshot } from "./class-archive-types";

afterEach(cleanup);

describe("ClassArchiveScreen entry removal", () => {
  it("AC-AR-004.04 opens confirmation dialog with selected entry identity and leaves entry untouched when cancelled", async () => {
    const user = userEvent.setup();

    const dhkV1 = createArchiveEntryFixture({
      id: "62000000-0000-4000-8000-000000000001",
      kind: "dhk",
      fileName: "DHK_Pertama.pdf",
      fileSize: 145_200,
      createdAt: "2026-12-01T08:00:00.000Z",
    });

    const dhkV2 = createArchiveEntryFixture({
      id: "62000000-0000-4000-8000-000000000002",
      kind: "dhk",
      fileName: "DHK_Revisi.pdf",
      fileSize: 204_800,
      createdAt: "2026-12-03T10:00:00.000Z",
    });

    const onRemove = vi.fn<(input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>>(
      async () => completedArchiveContractResult(dhkV1.id),
    );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[dhkV2, dhkV1]}
        onRemove={onRemove}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_Pertama.pdf" }));

    const dialog = screen.getByRole("dialog");

    expect(dialog).toHaveTextContent("Hapus dokumen dari riwayat?");
    expect(dialog).toHaveTextContent("DHK_Pertama.pdf");
    expect(dialog).toHaveTextContent("DHK");
    expect(dialog).toHaveTextContent("01 Des 2026, 15.00");
    expect(dialog).toHaveTextContent("142 KB");
    expect(dialog).not.toHaveTextContent("DHK_Revisi.pdf");

    await user.click(within(dialog).getByRole("button", { name: "Batal" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onRemove).not.toHaveBeenCalled();

    const rows = within(
      screen.getByRole("table", { name: "Riwayat dokumen terunggah" }),
    ).getAllByRole("row");

    expect(rows).toHaveLength(3);
    expect(
      within(screen.getByRole("region", { name: "Status arsip kelas" })).getByTestId(
        "archive-status-dhk",
      ),
    ).toHaveTextContent("Sudah Unggah");
  });

  it("AC-AR-004.01 AC-AR-004.04 deletes only the selected entry, refreshes committed status and lastChangedAt, and keeps Sudah Unggah while another version remains", async () => {
    const user = userEvent.setup();

    const dhkV1 = createArchiveEntryFixture({
      id: "62000000-0000-4000-8000-000000000003",
      kind: "dhk",
      fileName: "DHK_v1.pdf",
      createdAt: "2026-12-01T08:00:00.000Z",
    });

    const dhkV2 = createArchiveEntryFixture({
      id: "62000000-0000-4000-8000-000000000004",
      kind: "dhk",
      fileName: "DHK_v2.pdf",
      createdAt: "2026-12-02T08:00:00.000Z",
    });

    const dhunV1 = createArchiveEntryFixture({
      id: "62000000-0000-4000-8000-000000000005",
      kind: "dhun",
      fileName: "DHUN_v1.png",
      createdAt: "2026-12-03T08:00:00.000Z",
    });

    let resolveRemove: ((value: Result<ArchiveMutation>) => void) | undefined;

    const onRemove = vi.fn<(input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>>(
      () =>
        new Promise((resolve) => {
          resolveRemove = resolve;
        }),
    );

    const onRefreshHistory = vi.fn<() => Promise<Result<ClassArchiveSnapshot>>>(async () =>
      success({
        entries: [dhunV1, dhkV2],
        lastChangedAt: "2026-12-06T09:15:00.000Z",
      }),
    );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[dhunV1, dhkV2, dhkV1]}
        initialLastChangedAt="2026-12-03T08:00:00.000Z"
        onRefreshHistory={onRefreshHistory}
        onRemove={onRemove}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_v1.pdf" }));

    const dialog = screen.getByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Hapus dokumen" }));

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove.mock.calls[0]?.[0]).toMatchObject({
      classId: primaryArchiveClass.id,
      archiveId: dhkV1.id,
    });
    expect(onRemove.mock.calls[0]?.[0]?.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(within(dialog).getByRole("button", { name: "Menghapus..." })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Batal" })).toBeDisabled();

    resolveRemove?.(completedArchiveContractResult(dhkV1.id));

    const historySection = screen.getByRole("region", { name: "Riwayat dokumen terunggah" });

    expect(await within(historySection).findByRole("status")).toHaveTextContent(
      "Dokumen DHK (DHK_v1.pdf) berhasil dihapus.",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onRefreshHistory).toHaveBeenCalledTimes(1);

    const rows = within(
      screen.getByRole("table", { name: "Riwayat dokumen terunggah" }),
    ).getAllByRole("row");

    expect(rows).toHaveLength(3);
    expect(screen.queryByText("DHK_v1.pdf")).toBeNull();
    expect(screen.getByText("DHK_v2.pdf")).toBeVisible();
    expect(screen.getByText("DHUN_v1.png")).toBeVisible();

    const statusRegion = screen.getByRole("region", { name: "Status arsip kelas" });

    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-status-dhun")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-completeness")).toHaveTextContent("2/2");
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent(
      "06 Des 2026, 16.15",
    );
  });

  it("AC-AR-004.04 returns a document kind to Menunggu only after its last entry is deleted and updates completeness and empty history", async () => {
    const user = userEvent.setup();

    const lastDhk = createArchiveEntryFixture({
      id: "62000000-0000-4000-8000-000000000006",
      kind: "dhk",
      fileName: "DHK_Tunggal.pdf",
      createdAt: "2026-12-01T08:00:00.000Z",
    });

    const lastDhun = createArchiveEntryFixture({
      id: "62000000-0000-4000-8000-000000000007",
      kind: "dhun",
      fileName: "DHUN_Tunggal.png",
      createdAt: "2026-12-02T08:00:00.000Z",
    });

    const onRemove = vi
      .fn<(input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>>()
      .mockResolvedValueOnce(completedArchiveContractResult(lastDhk.id))
      .mockResolvedValueOnce(completedArchiveContractResult(lastDhun.id));

    const onRefreshHistory = vi
      .fn<() => Promise<Result<ClassArchiveSnapshot>>>()
      .mockResolvedValueOnce(
        success({
          entries: [lastDhun],
          lastChangedAt: "2026-12-07T04:00:00.000Z",
        }),
      )
      .mockResolvedValueOnce(
        success({
          entries: [],
          lastChangedAt: "2026-12-07T05:30:00.000Z",
        }),
      );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[lastDhun, lastDhk]}
        initialLastChangedAt="2026-12-02T08:00:00.000Z"
        onRefreshHistory={onRefreshHistory}
        onRemove={onRemove}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_Tunggal.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    const statusRegion = screen.getByRole("region", { name: "Status arsip kelas" });

    expect(await within(statusRegion).findByTestId("archive-completeness")).toHaveTextContent(
      "1/2",
    );
    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-status-dhun")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent(
      "07 Des 2026, 11.00",
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHUN_Tunggal.png" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(await within(statusRegion).findByTestId("archive-completeness")).toHaveTextContent(
      "0/2",
    );
    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-status-dhun")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent(
      "07 Des 2026, 12.30",
    );
    expect(screen.getByText("Belum ada dokumen arsip untuk kelas ini.")).toBeVisible();
  });
});
