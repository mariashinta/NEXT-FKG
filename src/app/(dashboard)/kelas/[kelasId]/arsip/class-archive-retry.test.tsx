// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  ARCHIVE_STORAGE_UNAVAILABLE_MESSAGE,
  type ArchiveMutation,
} from "@/modules/archive/client";
import { failure, success, type Result } from "@/modules/shared";
import { uploadClassArchive } from "./class-archive-client";
import { ClassArchiveScreen } from "./class-archive-screen";
import {
  completedArchiveContractResult,
  createArchiveEntryFixture,
  failedArchiveContractResult,
  primaryArchiveClass,
  validPdfBytes,
} from "./class-archive-test-fixtures";
import type { ClassArchiveSnapshot, ClassArchiveUploadInput } from "./class-archive-types";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

async function openUploadDialog(user: UserEvent): Promise<void> {
  await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));
}

function capturedFetchRequestId(
  calls: [RequestInfo | URL, RequestInit?][],
  callIndex: number,
): string {
  const body = calls[callIndex]?.[1]?.body;

  if (!(body instanceof FormData)) {
    throw new Error(`Expected FormData body at fetch call ${callIndex}.`);
  }

  return z.uuid().parse(body.get("requestId"));
}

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
    await openUploadDialog(user);
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), file);
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");
    expect(screen.getByText(/DHK_Pertama\.pdf/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(onUpload).toHaveBeenCalledTimes(2);
    expect(capturedRequestId(onUpload.mock.calls, 1)).toBe(
      capturedRequestId(onUpload.mock.calls, 0),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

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
    await openUploadDialog(user);
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), firstFile);
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(onUpload).toHaveBeenCalledTimes(2);
    expect(capturedRequestId(onUpload.mock.calls, 1)).not.toBe(
      capturedRequestId(onUpload.mock.calls, 0),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const secondFile = new File([validPdfBytes], "DHUN_B.pdf", { type: "application/pdf" });
    await openUploadDialog(user);
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhun");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), secondFile);
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");

    const thirdFile = new File([validPdfBytes], "DHUN_B_Reupload.pdf", {
      type: "application/pdf",
    });

    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), thirdFile);
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(onUpload).toHaveBeenCalledTimes(5);
    expect(capturedRequestId(onUpload.mock.calls, 3)).not.toBe(
      capturedRequestId(onUpload.mock.calls, 2),
    );
    expect(capturedRequestId(onUpload.mock.calls, 4)).toBe(
      capturedRequestId(onUpload.mock.calls, 3),
    );
  });

  it("AC-AR-001.03 preserves the original requestId when retrying through uploadClassArchive after an invalid 201 payload or JSON 504 response", async () => {
    const user = userEvent.setup();

    const committedFirst = createArchiveEntryFixture({
      id: "90000000-0000-4000-8000-000000000004",
      kind: "dhk",
      fileName: "DHK_Invalid201.pdf",
    });

    const committedSecond = createArchiveEntryFixture({
      id: "90000000-0000-4000-8000-000000000005",
      kind: "dhun",
      fileName: "DHUN_Timeout504.pdf",
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: { status: "unexpected" } }, { status: 201 }))
      .mockResolvedValueOnce(
        Response.json(
          { data: { status: "completed", archiveId: committedFirst.id } },
          { status: 201 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "GATEWAY_TIMEOUT", message: "Gateway timeout" } },
          { status: 504 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json(
          { data: { status: "completed", archiveId: committedSecond.id } },
          { status: 201 },
        ),
      );

    vi.stubGlobal("fetch", fetchMock);

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onUpload={uploadClassArchive}
      />,
    );

    await openUploadDialog(user);
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");
    await user.upload(
      screen.getByLabelText("Berkas dokumen arsip"),
      new File([validPdfBytes], "DHK_Invalid201.pdf", { type: "application/pdf" }),
    );
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(await screen.findByTestId("archive-upload-success")).toHaveTextContent(
      "Dokumen DHK berhasil diunggah ke kelas ini.",
    );
    expect(capturedFetchRequestId(fetchMock.mock.calls, 1)).toBe(
      capturedFetchRequestId(fetchMock.mock.calls, 0),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await openUploadDialog(user);
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhun");
    await user.upload(
      screen.getByLabelText("Berkas dokumen arsip"),
      new File([validPdfBytes], "DHUN_Timeout504.pdf", { type: "application/pdf" }),
    );
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Penyimpanan arsip gagal.");
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(await screen.findByTestId("archive-upload-success")).toHaveTextContent(
      "Dokumen DHUN berhasil diunggah ke kelas ini.",
    );
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(capturedFetchRequestId(fetchMock.mock.calls, 3)).toBe(
      capturedFetchRequestId(fetchMock.mock.calls, 2),
    );
  });
});
