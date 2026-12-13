// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ArchiveMutation, UUID } from "@/modules/archive";
import { success, type Result } from "@/modules/shared";
import { ClassArchiveScreen } from "./class-archive-screen";
import type { ClassArchiveSnapshot, ClassArchiveUploadInput } from "./class-archive-types";
import {
  completedArchiveContractResult,
  createArchiveEntryFixture,
  failedArchiveContractResult,
  pendingArchiveContractResult,
  primaryArchiveClass,
  rejectedArchiveContractResult,
  validPdfBytes,
} from "./class-archive-test-fixtures";

afterEach(cleanup);

async function openUploadDialog(user: UserEvent): Promise<HTMLElement> {
  await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

  return screen.getByRole("dialog", { name: "Unggah dokumen" });
}

describe("ClassArchiveScreen upload outcomes and recovery", () => {
  it("AC-AR-001.03 shows processing state during upload, keeps Menunggu on first failure, preserves existing history on re-upload failure, and recovers from initial load failure", async () => {
    const user = userEvent.setup();
    let resolveUpload: ((value: Result<ArchiveMutation>) => void) | undefined;

    const slowFailUpload = vi.fn<
      (input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>
    >(
      () =>
        new Promise<Result<ArchiveMutation>>((resolve) => {
          resolveUpload = resolve;
        }),
    );

    const { unmount } = render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onUpload={slowFailUpload}
      />,
    );

    const file = new File([validPdfBytes], "DHK_Pertama.pdf", { type: "application/pdf" });
    const replacement = new File([validPdfBytes], "DHK_Ganti.pdf", { type: "application/pdf" });

    await openUploadDialog(user);
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), file);
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(screen.getByRole("status")).toHaveTextContent("Mengunggah dokumen...");
    expect(screen.getByRole("button", { name: "Menyimpan..." })).toBeDisabled();
    expect(screen.getByLabelText("Berkas dokumen arsip")).toBeDisabled();
    expect(screen.getByLabelText("Jenis dokumen")).toBeDisabled();

    const dropzone = screen.getByLabelText("Berkas dokumen arsip").parentElement;

    if (!dropzone) throw new Error("Upload dropzone must exist.");

    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: {
          0: replacement,
          length: 1,
          item: (index: number) => (index === 0 ? replacement : null),
          [Symbol.iterator]: () => [replacement][Symbol.iterator](),
        },
      },
    });
    expect(screen.queryByText(/DHK_Ganti\.pdf/)).toBeNull();

    resolveUpload?.(failedArchiveContractResult());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Penyimpanan arsip gagal. Mulai unggahan baru jika ingin mencoba lagi.",
    );

    const statusRegion = screen.getByRole("region", { name: "Status arsip kelas" });
    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-completeness")).toHaveTextContent("0/2");
    expect(screen.getByText("Belum ada dokumen arsip untuk kelas ini.")).toBeVisible();

    unmount();

    const existingDhk = createArchiveEntryFixture({
      id: "70000000-0000-4000-8000-000000000001",
      kind: "dhk",
      fileName: "DHK_Tersimpan.pdf",
    });

    const rejectedReupload = vi.fn<
      (input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>
    >(async () => rejectedArchiveContractResult());

    const { unmount: unmountExisting } = render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[existingDhk]}
        onUpload={rejectedReupload}
      />,
    );

    await openUploadDialog(user);
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), file);
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Arsip belum dapat dimuat.");
    expect(
      within(screen.getByRole("region", { name: "Status arsip kelas" })).getByTestId(
        "archive-status-dhk",
      ),
    ).toHaveTextContent("Sudah Unggah");
    expect(screen.getByRole("table", { name: "Riwayat dokumen terunggah" })).toHaveTextContent(
      "DHK_Tersimpan.pdf",
    );

    unmountExisting();

    const onRefreshHistory = vi.fn<() => Promise<Result<ClassArchiveSnapshot>>>(async () =>
      success({ entries: [existingDhk], lastChangedAt: existingDhk.createdAt }),
    );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        initialError={{
          code: "DEPENDENCY_UNAVAILABLE",
          message: "Arsip belum dapat dimuat. Coba lagi.",
        }}
        onRefreshHistory={onRefreshHistory}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Arsip belum dapat dimuat. Coba lagi.");
    expect(screen.queryByRole("region", { name: "Status arsip kelas" })).toBeNull();
    expect(screen.queryByText("Belum ada dokumen arsip untuk kelas ini.")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(onRefreshHistory).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole("table", { name: "Riwayat dokumen terunggah" }),
    ).toHaveTextContent("DHK_Tersimpan.pdf");
  });

  it("AC-AR-001.03 keeps Menunggu while pending and reconciles to Sudah Unggah or failed when checking operation status", async () => {
    const user = userEvent.setup();
    const pendingEntries: ReturnType<typeof createArchiveEntryFixture>[] = [];
    const checkedRequestIds: string[] = [];

    const onUpload = vi.fn<(input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>>(
      async (input) => pendingArchiveContractResult(input.requestId),
    );

    const onCheckOperation = vi.fn<(requestId: UUID) => Promise<Result<ArchiveMutation>>>(
      async (requestId) => {
        checkedRequestIds.push(requestId);

        if (checkedRequestIds.length === 1) {
          return pendingArchiveContractResult(requestId);
        }

        const archiveId = "80000000-0000-4000-8000-000000000001";
        pendingEntries.unshift(
          createArchiveEntryFixture({
            id: archiveId,
            kind: "dhk",
            fileName: "DHK_Rekonsiliasi.pdf",
          }),
        );

        return completedArchiveContractResult(archiveId);
      },
    );

    const onRefreshHistory = vi.fn<() => Promise<Result<ClassArchiveSnapshot>>>(async () =>
      success({
        entries: [...pendingEntries],
        lastChangedAt: pendingEntries[0]?.createdAt ?? null,
      }),
    );

    const { unmount } = render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onCheckOperation={onCheckOperation}
        onRefreshHistory={onRefreshHistory}
        onUpload={onUpload}
      />,
    );

    await openUploadDialog(user);
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(
      screen.getByLabelText("Berkas dokumen arsip"),
      new File([validPdfBytes], "DHK_Rekonsiliasi.pdf", { type: "application/pdf" }),
    );
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    const pendingBanner = await screen.findByRole("status");
    expect(pendingBanner).toHaveTextContent(/menunggu konfirmasi penyimpanan/i);
    expect(pendingBanner).toHaveTextContent("DHK_Rekonsiliasi.pdf");

    const statusRegion = screen.getByRole("region", { name: "Status arsip kelas" });
    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent("Menunggu");
    expect(screen.getByText("Belum ada dokumen arsip untuk kelas ini.")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Periksa status unggahan" }));

    expect(onCheckOperation).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("status")).toHaveTextContent(/masih dalam proses verifikasi/i);
    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent("Menunggu");

    await user.click(screen.getByRole("button", { name: "Periksa status unggahan" }));

    expect(onCheckOperation).toHaveBeenCalledTimes(2);
    expect(checkedRequestIds[0]).toBe(checkedRequestIds[1]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(screen.getByRole("table", { name: "Riwayat dokumen terunggah" })).toHaveTextContent(
      "DHK_Rekonsiliasi.pdf",
    );

    unmount();

    const onFailedCheck = vi.fn<(requestId: UUID) => Promise<Result<ArchiveMutation>>>(async () =>
      failedArchiveContractResult(),
    );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onCheckOperation={onFailedCheck}
        onUpload={onUpload}
      />,
    );

    await openUploadDialog(user);
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhun");
    await user.upload(
      screen.getByLabelText("Berkas dokumen arsip"),
      new File([validPdfBytes], "DHUN_Gagal.pdf", { type: "application/pdf" }),
    );
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    await user.click(await screen.findByRole("button", { name: "Periksa status unggahan" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");
    expect(
      within(screen.getByRole("region", { name: "Status arsip kelas" })).getByTestId(
        "archive-status-dhun",
      ),
    ).toHaveTextContent("Menunggu");
  });
});
