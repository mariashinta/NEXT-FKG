// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MasterDataImportScreen } from "../master-data-import-screen";
import {
  mixedPreview,
  mixedReport,
  stubImportEndpoints,
  stubPendingFetch,
  validPreview,
} from "../master-data-import-test-fixtures";

const importUrl = "/api/master-data/imports/student";
const previewUrl = `${importUrl}/preview`;

function renderScreen(): void {
  render(<MasterDataImportScreen />);
}

async function chooseFile(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.upload(
    screen.getByLabelText("Berkas mahasiswa"),
    new File(["student rows"], "mahasiswa.csv", { type: "text/csv" }),
  );
  await screen.findByRole("button", { name: "Impor baris valid" });
}

async function confirmImport(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.click(screen.getByRole("button", { name: "Impor baris valid" }));
}

describe("Student import screen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
  });

  it("AC-MD-005.01 offers CSV and XLSX student template downloads", () => {
    renderScreen();
    const formatCard = screen.getByRole("region", { name: "Format berkas" });

    expect(within(formatCard).getByRole("link", { name: "Unduh templat Excel" })).toHaveAttribute(
      "href",
      "/api/master-data/imports/student/template?format=xlsx",
    );
    expect(within(formatCard).getByRole("link", { name: "Unduh templat CSV" })).toHaveAttribute(
      "href",
      "/api/master-data/imports/student/template?format=csv",
    );
  });

  it("AC-MD-005.02 previews the selected file and sends it only after confirmation", async () => {
    const user = userEvent.setup();
    const request = stubImportEndpoints({ preview: validPreview });

    renderScreen();
    await chooseFile(user);

    expect(request.mock.calls.map(([url]) => String(url))).toEqual([previewUrl]);

    await confirmImport(user);

    expect(request.mock.calls.map(([url]) => String(url))).toEqual([previewUrl, importUrl]);
    expect(request.mock.calls[1]?.[1]?.method).toBe("POST");

    const body = request.mock.calls[1]?.[1]?.body;

    if (!(body instanceof FormData)) throw new Error("Import body must be multipart form data.");

    expect(body.get("file")).toMatchObject({ name: "mahasiswa.csv" });
    expect(await screen.findByText("2 baris berhasil diimpor")).toBeVisible();
  });

  it("AC-MD-005.02, AC-MD-005.03, and AC-MD-005.05 show mixed import counts and row reasons", async () => {
    const user = userEvent.setup();
    stubImportEndpoints({ preview: mixedPreview, report: mixedReport });

    renderScreen();
    await chooseFile(user);

    const previewCard = screen.getByRole("region", { name: "Hasil pemeriksaan baris" });

    expect(within(previewCard).getByText("Siap diimpor")).toBeVisible();
    expect(within(previewCard).getByText("Dilewati")).toBeVisible();
    expect(within(previewCard).getByText("Gagal")).toBeVisible();
    expect(within(previewCard).getByText("NIM sudah terdaftar.")).toBeVisible();
    expect(within(previewCard).getByText("NIM wajib diisi.")).toBeVisible();

    await confirmImport(user);

    expect(await screen.findByText("2 baris berhasil diimpor")).toBeVisible();
    expect(screen.getByText("2 baris gagal")).toBeVisible();
    expect(screen.getByRole("row", { name: /3 NIM NIM sudah terdaftar/ })).toBeVisible();
    expect(screen.getByRole("row", { name: /4 NIM NIM wajib diisi/ })).toBeVisible();
  });

  it.each([
    "Kolom wajib tidak lengkap atau berulang.",
    "Berkas impor rusak atau tidak dapat dibaca.",
  ])("AC-MD-005.04 explains how to fix the rejected file: %s", async (errorMessage) => {
    const user = userEvent.setup();
    stubImportEndpoints({
      previewError: { error: { code: "VALIDATION_ERROR", message: errorMessage } },
    });

    renderScreen();
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["nim,nama"], "mahasiswa.csv", { type: "text/csv" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(errorMessage);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Periksa templat dan pastikan semua kolom wajib tersedia.",
    );
    expect(screen.queryByRole("button", { name: "Impor baris valid" })).not.toBeInTheDocument();
  });

  it("AC-MD-005.04 and AC-MD-007.04 reject an unsupported import file before submission", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const request = stubImportEndpoints();

    renderScreen();
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["data"], "mahasiswa.pdf", { type: "application/pdf" }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Gunakan berkas CSV atau XLSX.");
    expect(request).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Impor baris valid" })).not.toBeInTheDocument();
  });

  it("announces processing while a selected student file is being checked", async () => {
    const user = userEvent.setup();
    const pending = stubPendingFetch();

    renderScreen();
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["student rows"], "mahasiswa.xlsx"),
    );

    expect(screen.getByRole("status")).toHaveTextContent("Memeriksa berkas mahasiswa...");
    expect(screen.getByLabelText("Berkas mahasiswa")).toBeDisabled();
    pending.complete("/preview", { data: validPreview });
    expect(await screen.findByRole("button", { name: "Impor baris valid" })).toBeEnabled();
  });

  it("disables the file picker while a student import is pending", async () => {
    const user = userEvent.setup();
    const pending = stubPendingFetch();

    renderScreen();
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["student rows"], "mahasiswa.csv", { type: "text/csv" }),
    );
    pending.complete("/preview", { data: validPreview });
    await user.click(await screen.findByRole("button", { name: "Impor baris valid" }));

    expect(screen.getByRole("button", { name: "Mengimpor..." })).toBeDisabled();
    expect(screen.getByLabelText("Berkas mahasiswa")).toBeDisabled();
    pending.complete("/imports/student", { data: mixedReport });
    expect(await screen.findByText("2 baris berhasil diimpor")).toBeVisible();
  });

  it("ignores a dropped replacement file while a student preview is pending", async () => {
    const user = userEvent.setup();
    const pending = stubPendingFetch();
    const replacement = new File(["other rows"], "mahasiswa-lain.csv", { type: "text/csv" });

    renderScreen();
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["student rows"], "mahasiswa.csv", { type: "text/csv" }),
    );

    const dropTarget = screen.getByText("Seret berkas ke sini atau pilih berkas").parentElement;

    if (!dropTarget) throw new Error("Import drop target must exist.");

    const files: FileList = {
      0: replacement,
      length: 1,
      item: (index: number) => (index === 0 ? replacement : null),
      [Symbol.iterator]: () => [replacement][Symbol.iterator](),
    };

    fireEvent.drop(dropTarget, { dataTransfer: { files } });

    expect(screen.getByText("mahasiswa.csv")).toBeVisible();
    expect(screen.queryByText("mahasiswa-lain.csv")).not.toBeInTheDocument();
    pending.complete("/preview", { data: validPreview });
    expect(await screen.findByRole("button", { name: "Impor baris valid" })).toBeEnabled();
  });

  it("allows checking the selected student file again after a preview failure", async () => {
    const user = userEvent.setup();

    const request = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("network unavailable"))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: validPreview }), {
          headers: { "Content-Type": "application/json" },
          status: 200,
        }),
      );

    vi.stubGlobal("fetch", request);

    renderScreen();
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["student rows"], "mahasiswa.csv", { type: "text/csv" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Impor tidak dapat diproses.");
    await user.upload(
      screen.getByLabelText("Berkas mahasiswa"),
      new File(["student rows"], "mahasiswa.csv", { type: "text/csv" }),
    );

    expect(request).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole("button", { name: "Impor baris valid" })).toBeEnabled();
  });
});
