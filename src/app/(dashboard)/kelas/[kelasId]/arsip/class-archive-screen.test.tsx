// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ArchiveMutation } from "@/modules/archive";
import { success, type Result } from "@/modules/shared";
import { ClassArchiveScreen } from "./class-archive-screen";
import type { ClassArchiveSnapshot, ClassArchiveUploadInput } from "./class-archive-types";
import {
  completedArchiveContractResult,
  createArchiveEntryFixture,
  mixedClassArchiveEntries,
  primaryArchiveClass,
  validJpegBytes,
  validPdfBytes,
  validPngBytes,
} from "./class-archive-test-fixtures";

afterEach(cleanup);

describe("ClassArchiveScreen", () => {
  it("AC-AR-001.04 AC-AR-003.05 renders class context, read-only state without upload adapter, Asia/Jakarta deletion timestamp, class-isolated newest-first history, and kind filter", async () => {
    const user = userEvent.setup();

    const firstRender = render(
      <ClassArchiveScreen classItem={primaryArchiveClass} initialEntries={[]} />,
    );

    expect(screen.getByRole("link", { name: "Arsip Digital" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const contextRegion = screen.getByRole("region", { name: "Identitas kelas" });

    expect(contextRegion).toHaveTextContent(primaryArchiveClass.name);
    expect(contextRegion).toHaveTextContent(primaryArchiveClass.course.name);
    expect(contextRegion).toHaveTextContent("Ganjil 2026/2027");
    expect(screen.queryByLabelText(/Filter (Kelas|Semester|Mata Kuliah)/i)).toBeNull();

    const statusRegion = screen.getByRole("region", { name: "Status arsip kelas" });

    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-status-dhun")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-completeness")).toHaveTextContent("0/2");
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent("—");
    expect(screen.getByText(/Unggah dokumen belum tersedia\./)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Unggah dokumen" })).toBeNull();
    expect(screen.queryByLabelText("Berkas dokumen arsip")).toBeNull();
    expect(screen.getByText("Belum ada dokumen arsip untuk kelas ini.")).toBeVisible();

    firstRender.unmount();

    const postDeleteRender = render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        initialLastChangedAt="2026-12-05T12:00:00.000Z"
      />,
    );

    const postDeleteStatus = screen.getByRole("region", { name: "Status arsip kelas" });
    expect(within(postDeleteStatus).getByTestId("archive-completeness")).toHaveTextContent("0/2");
    expect(within(postDeleteStatus).getByTestId("archive-last-changed")).toHaveTextContent(
      "05 Des 2026, 19.00",
    );

    postDeleteRender.unmount();

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={mixedClassArchiveEntries}
        initialLastChangedAt="2026-12-06T03:30:00.000Z"
      />,
    );

    const populatedStatus = screen.getByRole("region", { name: "Status arsip kelas" });

    expect(within(populatedStatus).getByTestId("archive-status-dhk")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(populatedStatus).getByTestId("archive-status-dhun")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(populatedStatus).getByTestId("archive-completeness")).toHaveTextContent("2/2");
    expect(within(populatedStatus).getByTestId("archive-last-changed")).toHaveTextContent(
      "06 Des 2026, 10.30",
    );

    const historyTable = screen.getByRole("table", { name: "Riwayat dokumen terunggah" });
    const rows = within(historyTable).getAllByRole("row").slice(1);

    expect(rows).toHaveLength(5);
    expect(screen.queryByText("DHK_Kelas_Lain.pdf")).toBeNull();
    expect(rows[0]).toHaveTextContent("DHUN_Revisi_B.jpg");
    expect(rows[1]).toHaveTextContent("DHUN_Revisi_A.jpg");
    expect(rows[2]).toHaveTextContent("DHK_Revisi.pdf");
    expect(rows[3]).toHaveTextContent("DHUN_Pertama.png");
    expect(rows[4]).toHaveTextContent("DHK_Pertama.pdf");

    await user.selectOptions(screen.getByLabelText("Filter jenis dokumen"), "dhk");

    const dhkRows = within(historyTable).getAllByRole("row").slice(1);

    expect(dhkRows).toHaveLength(2);
    expect(dhkRows[0]).toHaveTextContent("DHK_Revisi.pdf");
    expect(dhkRows[1]).toHaveTextContent("DHK_Pertama.pdf");

    await user.selectOptions(screen.getByLabelText("Filter jenis dokumen"), "dhun");

    const dhunRows = within(historyTable).getAllByRole("row").slice(1);

    expect(dhunRows).toHaveLength(3);
    expect(dhunRows[0]).toHaveTextContent("DHUN_Revisi_B.jpg");
  });

  it("AC-AR-001.01 AC-AR-001.04 AC-AR-002.01 AC-AR-002.03 AC-AR-002.04 AC-AR-004.03 submits DHK and DHUN upload requests and renders refreshed status and version history", async () => {
    const user = userEvent.setup();

    const firstDhk = createArchiveEntryFixture({
      id: "60000000-0000-4000-8000-000000000001",
      kind: "dhk",
      fileName: "DHK_Pertemuan_v1.pdf",
      fileSize: validPdfBytes.byteLength,
      fileType: "application/pdf",
      createdAt: "2026-12-05T10:01:00.000Z",
    });

    const revisedDhk = createArchiveEntryFixture({
      id: "60000000-0000-4000-8000-000000000002",
      kind: "dhk",
      fileName: "DHK_Pertemuan_v2.jpg",
      fileSize: validJpegBytes.byteLength,
      fileType: "image/jpeg",
      createdAt: "2026-12-05T10:02:00.000Z",
    });

    const dhun = createArchiveEntryFixture({
      id: "60000000-0000-4000-8000-000000000003",
      kind: "dhun",
      fileName: "DHUN_UAS.png",
      fileSize: validPngBytes.byteLength,
      fileType: "image/png",
      createdAt: "2026-12-05T10:03:00.000Z",
    });

    const onUpload = vi
      .fn<(input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>>()
      .mockResolvedValueOnce(completedArchiveContractResult(firstDhk.id))
      .mockResolvedValueOnce(completedArchiveContractResult(revisedDhk.id))
      .mockResolvedValueOnce(completedArchiveContractResult(dhun.id));

    const onRefreshHistory = vi
      .fn<() => Promise<Result<ClassArchiveSnapshot>>>()
      .mockResolvedValueOnce(success({ entries: [firstDhk], lastChangedAt: firstDhk.createdAt }))
      .mockResolvedValueOnce(
        success({ entries: [revisedDhk, firstDhk], lastChangedAt: revisedDhk.createdAt }),
      )
      .mockResolvedValueOnce(
        success({ entries: [dhun, revisedDhk, firstDhk], lastChangedAt: dhun.createdAt }),
      );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onRefreshHistory={onRefreshHistory}
        onUpload={onUpload}
      />,
    );

    const statusRegion = screen.getByRole("region", { name: "Status arsip kelas" });
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent("—");

    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    const uploadSection = screen.getByRole("dialog", { name: "Unggah dokumen" });
    expect(uploadSection).toHaveTextContent(primaryArchiveClass.name);
    expect(uploadSection).toHaveTextContent(/PDF.*JPG.*JPEG.*PNG/);
    expect(uploadSection).toHaveTextContent("5 MB");

    const dhkFileV1 = new File([validPdfBytes], "DHK_Pertemuan_v1.pdf", {
      type: "application/pdf",
    });

    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), dhkFileV1);
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    expect(onUpload).toHaveBeenCalledTimes(1);
    expect(onRefreshHistory).toHaveBeenCalledTimes(1);
    expect(onUpload.mock.calls[0]?.[0]).toMatchObject({
      classId: primaryArchiveClass.id,
      kind: "dhk",
      file: dhkFileV1,
    });
    expect(onUpload.mock.calls[0]?.[0]?.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-status-dhun")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-completeness")).toHaveTextContent("1/2");
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent(
      "05 Des 2026, 17.01",
    );

    const dhkFileV2 = new File([validJpegBytes], "DHK_Pertemuan_v2.jpg", { type: "image/jpeg" });
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), dhkFileV2);
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    const dhunFile = new File([validPngBytes], "DHUN_UAS.png", { type: "image/png" });
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhun");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), dhunFile);
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(onUpload).toHaveBeenCalledTimes(3);
    expect(onRefreshHistory).toHaveBeenCalledTimes(3);
    expect(onUpload.mock.calls[1]?.[0]).toMatchObject({
      classId: primaryArchiveClass.id,
      kind: "dhk",
      file: dhkFileV2,
    });
    expect(onUpload.mock.calls[2]?.[0]).toMatchObject({
      classId: primaryArchiveClass.id,
      kind: "dhun",
      file: dhunFile,
    });

    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-status-dhun")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-completeness")).toHaveTextContent("2/2");
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent(
      "05 Des 2026, 17.03",
    );

    const historyTable = screen.getByRole("table", { name: "Riwayat dokumen terunggah" });
    const rows = within(historyTable).getAllByRole("row").slice(1);

    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("DHUN_UAS.png");
    expect(rows[1]).toHaveTextContent("DHK_Pertemuan_v2.jpg");
    expect(rows[2]).toHaveTextContent("DHK_Pertemuan_v1.pdf");
  });

  it("AC-UI-001.11 opens the upload dialog from the header action and closes it via Batal or dialog cancel", async () => {
    const user = userEvent.setup();

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onUpload={vi.fn<(input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>>()}
      />,
    );

    const openButton = screen.getByRole("button", { name: "Unggah dokumen" });

    await user.click(openButton);
    const dialog = screen.getByRole("dialog", { name: "Unggah dokumen" });
    expect(dialog).toBeVisible();

    await user.click(within(dialog).getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await user.click(openButton);
    const reopenedDialog = screen.getByRole("dialog", { name: "Unggah dokumen" });
    expect(reopenedDialog).toBeVisible();

    fireEvent(reopenedDialog, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
