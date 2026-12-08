// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ArchiveEntry, ArchiveMutation } from "@/modules/archive";
import { success, type Result } from "@/modules/shared";
import { ClassArchiveScreen } from "./class-archive-screen";
import type { ClassArchiveUploadInput } from "./class-archive-types";
import {
  completedArchiveContractResult,
  createArchiveEntryFixture,
  otherArchiveClassId,
  primaryArchiveClass,
  validJpegBytes,
  validPdfBytes,
  validPngBytes,
} from "./class-archive-test-fixtures";

afterEach(cleanup);

describe("ClassArchiveScreen", () => {
  it("AC-AR-001.04 AC-AR-003.05 renders class context, empty status, class-isolated newest-first history, and kind filter", async () => {
    const user = userEvent.setup();

    const { unmount } = render(
      <ClassArchiveScreen classItem={primaryArchiveClass} initialEntries={[]} />,
    );

    expect(screen.getByRole("link", { name: "Arsip Digital" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const contextRegion = screen.getByRole("region", { name: "Konteks kelas" });

    expect(contextRegion).toHaveTextContent(primaryArchiveClass.name);
    expect(contextRegion).toHaveTextContent(primaryArchiveClass.course.name);
    expect(contextRegion).toHaveTextContent("Ganjil 2026/2027");
    expect(screen.queryByLabelText(/Filter (Kelas|Semester|Mata Kuliah)/i)).toBeNull();

    const statusRegion = screen.getByRole("region", { name: "Status arsip kelas" });

    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-status-dhun")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-completeness")).toHaveTextContent("0/2");
    expect(within(statusRegion).getByTestId("archive-last-changed")).toHaveTextContent("—");
    expect(screen.getByText("Belum ada dokumen arsip untuk kelas ini.")).toBeVisible();

    unmount();

    const olderDhk = createArchiveEntryFixture({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      kind: "dhk",
      fileName: "DHK_Pertama.pdf",
      createdAt: "2026-12-01T08:00:00.000Z",
    });

    const middleDhun = createArchiveEntryFixture({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
      kind: "dhun",
      fileName: "DHUN_Pertama.png",
      createdAt: "2026-12-02T09:00:00.000Z",
    });

    const newerDhk = createArchiveEntryFixture({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
      kind: "dhk",
      fileName: "DHK_Revisi.pdf",
      createdAt: "2026-12-03T10:00:00.000Z",
    });

    const secondDhunSameTimestampLowId = createArchiveEntryFixture({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
      kind: "dhun",
      fileName: "DHUN_Revisi_A.jpg",
      fileType: "image/jpeg",
      createdAt: "2026-12-04T11:00:00.000Z",
    });

    const secondDhunSameTimestampHighId = createArchiveEntryFixture({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5",
      kind: "dhun",
      fileName: "DHUN_Revisi_B.jpg",
      fileType: "image/jpeg",
      createdAt: "2026-12-04T11:00:00.000Z",
    });

    const foreignClassEntry = createArchiveEntryFixture({
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
      classId: otherArchiveClassId,
      kind: "dhk",
      fileName: "DHK_Kelas_Lain.pdf",
      createdAt: "2026-12-05T12:00:00.000Z",
    });

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[
          olderDhk,
          foreignClassEntry,
          secondDhunSameTimestampLowId,
          middleDhun,
          newerDhk,
          secondDhunSameTimestampHighId,
        ]}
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

  it("AC-AR-001.01 AC-AR-001.04 AC-AR-002.01 AC-AR-002.03 AC-AR-002.04 AC-AR-004.03 uploads DHK and DHUN independently and preserves earlier versions", async () => {
    const user = userEvent.setup();
    const storedEntries: ArchiveEntry[] = [];
    const uploadedPayloads: ClassArchiveUploadInput[] = [];

    const onUpload = vi.fn<(input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>>(
      async (input) => {
        uploadedPayloads.push(input);
        const archiveId = `60000000-0000-4000-8000-00000000000${uploadedPayloads.length}`;
        storedEntries.unshift(
          createArchiveEntryFixture({
            id: archiveId,
            classId: input.classId,
            kind: input.kind,
            fileName: input.file.name,
            fileSize: input.file.size,
            fileType:
              input.file.type === "image/png" || input.file.type === "image/jpeg"
                ? input.file.type
                : "application/pdf",
            createdAt: `2026-12-05T10:0${uploadedPayloads.length}:00.000Z`,
          }),
        );

        return completedArchiveContractResult(archiveId);
      },
    );

    const onRefreshHistory = vi.fn<() => Promise<Result<ArchiveEntry[]>>>(async () =>
      success([...storedEntries]),
    );

    const { unmount } = render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onRefreshHistory={onRefreshHistory}
        onUpload={onUpload}
      />,
    );

    const uploadSection = screen.getByRole("region", { name: "Unggah dokumen" });
    expect(uploadSection).toHaveTextContent(primaryArchiveClass.name);
    expect(uploadSection).toHaveTextContent(/PDF.*JPG.*JPEG.*PNG/);
    expect(uploadSection).toHaveTextContent("5 MB");

    const dhkFileV1 = new File([validPdfBytes], "DHK_Pertemuan_v1.pdf", {
      type: "application/pdf",
    });

    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), dhkFileV1);
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    expect(onUpload).toHaveBeenCalledTimes(1);
    expect(uploadedPayloads[0]).toMatchObject({
      classId: primaryArchiveClass.id,
      kind: "dhk",
      file: dhkFileV1,
    });
    expect(uploadedPayloads[0]?.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    const statusRegion = screen.getByRole("region", { name: "Status arsip kelas" });

    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-status-dhun")).toHaveTextContent("Menunggu");
    expect(within(statusRegion).getByTestId("archive-completeness")).toHaveTextContent("1/2");

    const dhkFileV2 = new File([validJpegBytes], "DHK_Pertemuan_v2.jpg", {
      type: "image/jpeg",
    });

    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), dhkFileV2);
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    const dhunFile = new File([validPngBytes], "DHUN_UAS.png", {
      type: "image/png",
    });

    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhun");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), dhunFile);
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    expect(within(statusRegion).getByTestId("archive-status-dhk")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-status-dhun")).toHaveTextContent(
      "Sudah Unggah",
    );
    expect(within(statusRegion).getByTestId("archive-completeness")).toHaveTextContent("2/2");

    const historyTable = screen.getByRole("table", { name: "Riwayat dokumen terunggah" });
    const rows = within(historyTable).getAllByRole("row").slice(1);

    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("DHUN");
    expect(rows[0]).toHaveTextContent("DHUN_UAS.png");
    expect(rows[1]).toHaveTextContent("DHK");
    expect(rows[1]).toHaveTextContent("DHK_Pertemuan_v2.jpg");
    expect(rows[2]).toHaveTextContent("DHK");
    expect(rows[2]).toHaveTextContent("DHK_Pertemuan_v1.pdf");

    unmount();

    render(<ClassArchiveScreen classItem={primaryArchiveClass} initialEntries={[]} />);

    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhun");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), dhunFile);
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhun");
    await user.upload(
      screen.getByLabelText("Berkas dokumen arsip"),
      new File([validJpegBytes], "DHUN_UAS_v2.jpg", { type: "image/jpeg" }),
    );
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    const localStatus = screen.getByRole("region", { name: "Status arsip kelas" });
    expect(within(localStatus).getByTestId("archive-status-dhk")).toHaveTextContent("Menunggu");
    expect(within(localStatus).getByTestId("archive-status-dhun")).toHaveTextContent(
      "Sudah Unggah",
    );
    const localTable = screen.getByRole("table", { name: "Riwayat dokumen terunggah" });
    expect(localTable).toHaveTextContent("DHUN_UAS_v2.jpg");
    expect(localTable).toHaveTextContent("DHUN_UAS.png");
  });
});
