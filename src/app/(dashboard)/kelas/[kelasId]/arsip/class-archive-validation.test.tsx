// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_ARCHIVE_BYTES } from "@/modules/archive/client";
import { failure, type Result } from "@/modules/shared";
import type { ArchiveMutation } from "@/modules/archive";
import { ClassArchiveScreen } from "./class-archive-screen";
import type { ClassArchiveUploadInput } from "./class-archive-types";
import { primaryArchiveClass, validPdfBytes } from "./class-archive-test-fixtures";

afterEach(cleanup);

describe("ClassArchiveScreen file validation", () => {
  it("AC-AR-001.02 AC-AR-002.02 rejects oversized, empty, unsupported, and missing-kind submissions while showing accepted formats and 5 MB limit", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const onUpload = vi.fn<(input: ClassArchiveUploadInput) => Promise<never>>();

    const { unmount } = render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onUpload={onUpload}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));

    const uploadSection = screen.getByRole("dialog", { name: "Unggah dokumen" });
    expect(uploadSection).toHaveTextContent(/PDF, JPG, JPEG, atau PNG/);
    expect(uploadSection).toHaveTextContent("5 MB");

    await user.upload(
      screen.getByLabelText("Berkas dokumen arsip"),
      new File([validPdfBytes], "DHK_Tanpa_Jenis.pdf", { type: "application/pdf" }),
    );
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Pilih jenis dokumen DHK atau DHUN.");
    expect(onUpload).not.toHaveBeenCalled();

    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhk");

    const oversizedFile = new File([new Uint8Array(MAX_ARCHIVE_BYTES + 1)], "DHK_Besar.pdf", {
      type: "application/pdf",
    });

    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), oversizedFile);

    const oversizedAlert = screen.getByRole("alert");
    expect(oversizedAlert).toHaveTextContent("5 MB");
    expect(oversizedAlert).toHaveTextContent(/PDF.*JPG.*JPEG.*PNG/);
    expect(screen.getByRole("button", { name: "Simpan dokumen" })).toBeDisabled();
    expect(onUpload).not.toHaveBeenCalled();

    const emptyFile = new File([], "DHUN_Kosong.png", { type: "image/png" });

    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhun");
    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), emptyFile);

    expect(screen.getByRole("alert")).toHaveTextContent(/kosong/i);
    expect(screen.getByRole("alert")).toHaveTextContent("5 MB");
    expect(screen.getByRole("button", { name: "Simpan dokumen" })).toBeDisabled();

    const unsupportedFile = new File(["plain text"], "catatan.txt", { type: "text/plain" });

    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), unsupportedFile);

    const typeAlert = screen.getByRole("alert");
    expect(typeAlert).toHaveTextContent(/Format berkas tidak didukung/);
    expect(typeAlert).toHaveTextContent(/PDF, JPG, JPEG, atau PNG/);
    expect(typeAlert).toHaveTextContent("5 MB");
    expect(screen.getByRole("button", { name: "Simpan dokumen" })).toBeDisabled();

    const mismatchedFile = new File([validPdfBytes], "palsu.pdf", { type: "image/png" });

    await user.upload(screen.getByLabelText("Berkas dokumen arsip"), mismatchedFile);
    expect(screen.getByRole("alert")).toHaveTextContent(/Format berkas tidak didukung/);
    expect(screen.getByRole("button", { name: "Simpan dokumen" })).toBeDisabled();

    unmount();

    const serverRejectedUpload = vi.fn<
      (input: ClassArchiveUploadInput) => Promise<Result<ArchiveMutation>>
    >(async () =>
      failure<ArchiveMutation>(
        "UNSUPPORTED_FILE_TYPE",
        "Isi berkas tidak sesuai format. Gunakan berkas PDF, JPG, JPEG, atau PNG dengan ukuran maksimal 5 MB.",
      ),
    );

    render(
      <ClassArchiveScreen
        classItem={primaryArchiveClass}
        initialEntries={[]}
        onUpload={serverRejectedUpload}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Unggah dokumen" }));
    await user.selectOptions(screen.getByLabelText("Jenis dokumen"), "dhun");
    await user.upload(
      screen.getByLabelText("Berkas dokumen arsip"),
      new File(["not-a-real-pdf"], "spoofed.pdf", { type: "application/pdf" }),
    );
    await user.click(screen.getByRole("button", { name: "Simpan dokumen" }));

    expect(serverRejectedUpload).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Isi berkas tidak sesuai format.*PDF, JPG, JPEG, atau PNG.*5 MB/,
    );
    expect(
      within(screen.getByRole("region", { name: "Status arsip kelas" })).getByTestId(
        "archive-status-dhun",
      ),
    ).toHaveTextContent("Menunggu");
    expect(onUpload).not.toHaveBeenCalled();

    const dropzone = screen.getByLabelText("Berkas dokumen arsip").parentElement;

    if (!dropzone) throw new Error("Upload dropzone must exist.");

    const droppedUnsupported = new File(["bad"], "notes.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: {
          0: droppedUnsupported,
          length: 1,
          item: (index: number) => (index === 0 ? droppedUnsupported : null),
          [Symbol.iterator]: () => [droppedUnsupported][Symbol.iterator](),
        },
      },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(/Format berkas tidak didukung/);
  });
});
