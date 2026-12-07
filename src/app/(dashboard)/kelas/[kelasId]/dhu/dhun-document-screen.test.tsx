// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { DocumentRequest, OperationalDocumentModel } from "@/modules/operational-documents";
import { failure, success, type Result } from "@/modules/shared";
import { DhunDocumentScreen } from "./dhun-document-screen";
import { createDhunScreenTestModel, dhunTestClassId as classId } from "./dhun-screen-test-fixtures";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

describe("DhunDocumentScreen", () => {
  it("AC-OP-002.01 renders class context without filters, switches UTS/UAS, refreshes before Print, and downloads with the selected examType", async () => {
    const user = userEvent.setup();
    const initialModel = createDhunScreenTestModel({ examType: "uas" });

    const refreshedUtsModel = createDhunScreenTestModel({
      examType: "uts",
      pengampuName: "drg. Hendra Wijaya, Sp.BM",
    });

    const printedSnapshots: string[] = [];

    vi.stubGlobal("print", () => {
      const article = screen.getByRole("article", { name: "Isi dokumen DHUN" });
      printedSnapshots.push(article.textContent ?? "");
    });

    const fetchStub = vi.fn<typeof fetch>(
      async () =>
        new Response(new Uint8Array([80, 75, 3, 4]), {
          status: 200,
          headers: {
            "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": 'attachment; filename="DHUN-UTS_S2-MIKG.xlsx"',
          },
        }),
    );

    vi.stubGlobal("fetch", fetchStub);

    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn<(object: Blob | MediaSource) => string>(
      () => "blob:http://localhost/test-dhun",
    );
    URL.revokeObjectURL = vi.fn<(url: string) => void>();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    const onRefresh = vi.fn<
      (request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>
    >(async () => success(refreshedUtsModel));

    try {
      render(
        <DhunDocumentScreen classId={classId} initialModel={initialModel} onRefresh={onRefresh} />,
      );

      const contextHeader = screen.getByRole("region", { name: "Konteks kelas" });
      expect(contextHeader).toHaveTextContent(classContextMock.name);
      expect(contextHeader).toHaveTextContent(classContextMock.course.name);
      expect(contextHeader).toHaveTextContent(
        `${classContextMock.semester.term} ${classContextMock.semester.startYear}/${classContextMock.semester.endYear}`,
      );

      expect(screen.queryByLabelText(/Filter (Kelas|Mata Kuliah|Semester)/i)).toBeNull();
      expect(screen.queryByText(/Ringkasan Berkas Ekspor/i)).toBeNull();
      expect(screen.queryByLabelText(/Ukuran Kertas/i)).toBeNull();

      const previewArticle = screen.getByRole("article", { name: "Isi dokumen DHUN" });
      expect(previewArticle).toHaveTextContent("Ujian Akhir Semester (UAS)");

      await user.selectOptions(screen.getByLabelText("Jenis ujian"), "uts");

      expect(screen.getByRole("article", { name: "Isi dokumen DHUN" })).toHaveTextContent(
        "Ujian Tengah Semester (UTS)",
      );

      await user.click(screen.getByRole("button", { name: "Print" }));

      expect(onRefresh).toHaveBeenLastCalledWith({ classId, kind: "dhun", examType: "uts" });
      expect(printedSnapshots).toHaveLength(1);
      expect(printedSnapshots[0]).toContain("Ujian Tengah Semester (UTS)");
      expect(printedSnapshots[0]).toContain("drg. Hendra Wijaya, Sp.BM");

      await user.selectOptions(screen.getByLabelText("Format ekspor"), "xlsx");
      await user.click(screen.getByRole("button", { name: "Unduh Dokumen" }));

      expect(fetchStub).toHaveBeenCalledWith(
        `/api/classes/${classId}/documents/dhun?format=xlsx&examType=uts`,
        expect.objectContaining({ cache: "no-store" }),
      );
    } finally {
      URL.createObjectURL = originalCreateObjectUrl;
      URL.revokeObjectURL = originalRevokeObjectUrl;
    }
  });

  it("AC-OP-002.04 keeps class context visible, suppresses preview, and disables controls when roster is empty", async () => {
    const user = userEvent.setup();
    const initialModel = createDhunScreenTestModel({ examType: "uas" });

    const { unmount } = render(
      <DhunDocumentScreen
        classId={classId}
        initialContext={initialModel.context}
        initialError={{ code: "EMPTY_ROSTER", message: "Kelas belum memiliki peserta aktif." }}
        initialModel={null}
      />,
    );

    expect(screen.getByRole("region", { name: "Konteks kelas" })).toHaveTextContent(
      classContextMock.name,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Kelas belum memiliki peserta aktif.");
    expect(screen.queryByRole("article", { name: "Isi dokumen DHUN" })).toBeNull();
    expect(screen.getByLabelText("Jenis ujian")).toBeDisabled();
    expect(screen.getByLabelText("Format ekspor")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Print" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();

    unmount();

    const printSpy = vi.fn<() => void>();
    vi.stubGlobal("print", printSpy);

    const onRefresh = vi.fn<() => Promise<Result<OperationalDocumentModel>>>(async () =>
      failure("EMPTY_ROSTER", "Kelas belum memiliki peserta aktif."),
    );

    render(
      <DhunDocumentScreen classId={classId} initialModel={initialModel} onRefresh={onRefresh} />,
    );

    await user.click(screen.getByRole("button", { name: "Print" }));

    expect(printSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("region", { name: "Konteks kelas" })).toHaveTextContent(
      classContextMock.name,
    );
    expect(screen.queryByRole("article", { name: "Isi dokumen DHUN" })).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("Kelas belum memiliki peserta aktif.");
    expect(screen.getByLabelText("Jenis ujian")).toBeDisabled();
  });
});
