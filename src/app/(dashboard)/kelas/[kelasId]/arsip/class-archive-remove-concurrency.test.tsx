// @vitest-environment jsdom

import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ArchiveMutation, DeleteArchiveInput, UUID } from "@/modules/archive/client";
import { success } from "@/modules/shared";
import type { Result } from "@/modules/shared";
import { formatArchiveTimestamp } from "./class-archive-helpers";
import { ClassArchiveScreen } from "./class-archive-screen";
import {
  completedArchiveContractResult,
  createArchiveEntryFixture,
  pendingArchiveContractResult,
  primaryArchiveClass,
} from "./class-archive-test-fixtures";
import type { ClassArchiveSnapshot } from "./class-archive-types";

afterEach(cleanup);

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
};

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;

  const promise = new Promise<T>((resolver) => {
    resolve = resolver;
  });

  return { promise, resolve };
}

describe("ClassArchiveScreen concurrent removal safety", () => {
  it("AC-AR-004.04 preserves entry A retry requestId after deleting entry B when A had a lost response", async () => {
    const user = userEvent.setup();

    const entryA = createArchiveEntryFixture({
      id: "64000000-0000-4000-8000-000000000001",
      kind: "dhk",
      fileName: "DHK_A.pdf",
      createdAt: "2026-12-01T08:00:00.000Z",
    });

    const entryB = createArchiveEntryFixture({
      id: "64000000-0000-4000-8000-000000000002",
      kind: "dhun",
      fileName: "DHUN_B.png",
      createdAt: "2026-12-02T08:00:00.000Z",
    });

    const onRemove = vi
      .fn<(input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>>()
      .mockRejectedValueOnce(new Error("Connection reset"))
      .mockResolvedValueOnce(completedArchiveContractResult(entryB.id))
      .mockResolvedValueOnce(completedArchiveContractResult(entryA.id));

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[entryB, entryA]}
        onRemove={onRemove}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_A.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Penghapusan berkas arsip gagal.");

    await user.click(screen.getByRole("button", { name: "Hapus DHUN_B.png" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Dokumen DHUN (DHUN_B.png) berhasil dihapus.",
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_A.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Dokumen DHK (DHK_A.pdf) berhasil dihapus.",
    );

    const requestIds = onRemove.mock.calls.map((call) => call[0]?.requestId);

    expect(requestIds).toHaveLength(3);
    expect(requestIds[1]).not.toBe(requestIds[0]);
    expect(requestIds[2]).toBe(requestIds[0]);
  });

  it("AC-AR-004.04 prevents an overlapping stale history refresh from restoring a deleted entry", async () => {
    const user = userEvent.setup();

    const entryA = createArchiveEntryFixture({
      id: "64000000-0000-4000-8000-000000000003",
      kind: "dhk",
      fileName: "DHK_A.pdf",
      createdAt: "2026-12-01T08:00:00.000Z",
    });

    const entryB = createArchiveEntryFixture({
      id: "64000000-0000-4000-8000-000000000004",
      kind: "dhun",
      fileName: "DHUN_B.png",
      createdAt: "2026-12-02T08:00:00.000Z",
    });

    const freshLastChangedAt = "2026-12-03T10:00:00.000Z";
    const staleRefresh = createDeferred<Result<ClassArchiveSnapshot>>();

    const onRemove = vi
      .fn<(input: DeleteArchiveInput) => Promise<Result<ArchiveMutation>>>()
      .mockImplementationOnce(async ({ requestId }) => pendingArchiveContractResult(requestId))
      .mockResolvedValueOnce(completedArchiveContractResult(entryB.id));

    const onCheckOperation = vi
      .fn<(requestId: UUID) => Promise<Result<ArchiveMutation>>>()
      .mockResolvedValueOnce(completedArchiveContractResult(entryA.id));

    const onRefreshHistory = vi
      .fn<() => Promise<Result<ClassArchiveSnapshot>>>()
      .mockImplementationOnce(async () => staleRefresh.promise)
      .mockResolvedValueOnce(success({ entries: [], lastChangedAt: freshLastChangedAt }));

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[entryB, entryA]}
        initialLastChangedAt={entryB.createdAt}
        onCheckOperation={onCheckOperation}
        onRefreshHistory={onRefreshHistory}
        onRemove={onRemove}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hapus DHK_A.pdf" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    expect(await screen.findByRole("button", { name: "Periksa status penghapusan" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Periksa status penghapusan" }));
    await vi.waitFor(() => {
      expect(onRefreshHistory).toHaveBeenCalledTimes(1);
    });

    await user.click(screen.getByRole("button", { name: "Hapus DHUN_B.png" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus dokumen" }),
    );

    await vi.waitFor(() => {
      expect(screen.queryByRole("button", { name: "Hapus DHUN_B.png" })).toBeNull();
    });

    expect(screen.getByTestId("archive-status-dhun")).toHaveTextContent("Menunggu");
    expect(screen.getByTestId("archive-completeness")).toHaveTextContent("0/2");

    await act(async () => {
      staleRefresh.resolve(
        success({ entries: [entryB], lastChangedAt: "2026-12-03T09:00:00.000Z" }),
      );
      await staleRefresh.promise;
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onRefreshHistory).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "Hapus DHK_A.pdf" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Hapus DHUN_B.png" })).toBeNull();
    expect(screen.getByTestId("archive-status-dhk")).toHaveTextContent("Menunggu");
    expect(screen.getByTestId("archive-status-dhun")).toHaveTextContent("Menunggu");
    expect(screen.getByTestId("archive-completeness")).toHaveTextContent("0/2");
    expect(screen.getByTestId("archive-last-changed")).toHaveTextContent(
      formatArchiveTimestamp(freshLastChangedAt),
    );
  });
});
