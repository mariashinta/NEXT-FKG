// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
  type ArchiveMutation,
} from "@/modules/archive/client";
import { failure, success, type Result } from "@/modules/shared";
import { ClassArchiveScreen } from "./class-archive-screen";
import {
  completedArchiveContractResult,
  createArchiveEntryFixture,
  failedArchiveContractResult,
  primaryArchiveClass,
  validPdfBytes,
} from "./class-archive-test-fixtures";
import type { ClassArchiveSnapshot, ClassArchiveUploadInput } from "./class-archive-types";

afterEach(cleanup);

function capturedRequestId(calls: ClassArchiveUploadInput[][], callIndex: number): string {
  const input = calls[callIndex]?.[0];

  if (!input) {
    throw new Error(`Expected upload call ${callIndex} to carry input.`);
  }

  return input.requestId;
}

describe("ClassArchiveScreen retry idempotency", () => {
  it("AC-AR-001.03 AC-AR-002.01 reuses the same requestId when retrying after an unknown upload result and refreshes a single entry", async () => {
    const user = userEvent.setup();

    const committedEntry = createArchiveEntryFixture({
      id: "90000000-0000-4000-8000-000000000001",
      kind: "dhk",
      fileName: "DHK_Pertama.pdf",
      createdAt: "2026-12-08T10:00:00.000Z",
    });

    const onUpload = vi
      .fn<(input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>>()
      .mockResolvedValueOnce(failure("UPLOAD_RESULT_UNKNOWN", ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE))
      .mockResolvedValueOnce(completedArchiveContractResult(committedEntry.id));

    const onRefreshHistory = vi.fn<() => Promise<Result<ClassArchiveSnapshot>>>(async () =>
      success({ entries: [committedEntry], lastChangedAt: committedEntry.createdAt }),
    );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onRefreshHistory={onRefreshHistory}
        onUpload={onUpload}
      />,
    );

    const file = new File([validPdfBytes], "DHK_Pertama.pdf", { type: "application/pdf" });
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), file);
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");
    expect(screen.getByText(/DHK_Pertama\.pdf/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    expect(onUpload).toHaveBeenCalledTimes(2);
    expect(capturedRequestId(onUpload.mock.calls, 1)).toBe(
      capturedRequestId(onUpload.mock.calls, 0),
    );

    const historyTable = await screen.findByRole("table", { name: "Riwayat dokumen terunggah" });
    expect(within(historyTable).getAllByRole("row").slice(1)).toHaveLength(1);
  });

  it("AC-AR-001.03 generates a new requestId after definitive failure, when file changes, and preserves requestId on thrown upload rejections", async () => {
    const user = userEvent.setup();

    const committedA = createArchiveEntryFixture({
      id: "90000000-0000-4000-8000-000000000002",
      kind: "dhk",
      fileName: "DHK_A.pdf",
    });

    const committedB = createArchiveEntryFixture({
      id: "90000000-0000-4000-8000-000000000003",
      kind: "dhun",
      fileName: "DHUN_B.pdf",
    });

    const onUpload = vi
      .fn<(input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>>()
      .mockResolvedValueOnce(failedArchiveContractResult("STORAGE_UNAVAILABLE"))
      .mockResolvedValueOnce(completedArchiveContractResult(committedA.id))
      .mockResolvedValueOnce(failure("UPLOAD_RESULT_UNKNOWN", ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE))
      .mockRejectedValueOnce(new Error("Connection reset"))
      .mockResolvedValueOnce(completedArchiveContractResult(committedB.id));

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onUpload={onUpload}
      />,
    );

    const firstFile = new File([validPdfBytes], "DHK_A.pdf", { type: "application/pdf" });
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), firstFile);
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    expect(onUpload).toHaveBeenCalledTimes(2);
    expect(capturedRequestId(onUpload.mock.calls, 1)).not.toBe(
      capturedRequestId(onUpload.mock.calls, 0),
    );

    const secondFile = new File([validPdfBytes], "DHUN_B.pdf", { type: "application/pdf" });
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhun");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), secondFile);
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");

    const thirdFile = new File([validPdfBytes], "DHUN_B_Reupload.pdf", {
      type: "application/pdf",
    });

    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), thirdFile);
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");
    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    expect(onUpload).toHaveBeenCalledTimes(5);
    expect(capturedRequestId(onUpload.mock.calls, 3)).not.toBe(
      capturedRequestId(onUpload.mock.calls, 2),
    );
    expect(capturedRequestId(onUpload.mock.calls, 4)).toBe(
      capturedRequestId(onUpload.mock.calls, 3),
    );
  });
});
