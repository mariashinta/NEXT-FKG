// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { DocumentRequest, OperationalDocumentModel } from "@/modules/operational-documents";
import { failure, success, type Result } from "@/modules/shared";
import { DhunDocumentScreen } from "./dhun-document-screen";
import type { DhunDocumentModel } from "./use-dhun-document-state";

const classId = classContextMock.id;

function createDhunModel(options?: {
  examType?: "uas" | "uts";
  pjmkName?: string;
  pengampuName?: string;
  students?: DhunDocumentModel["students"];
}): DhunDocumentModel {
  return {
    kind: "dhun",
    examType: options?.examType ?? "uas",
    context: {
      id: classContextMock.id,
      name: classContextMock.name,
      cohortYear: classContextMock.cohortYear,
      semester: classContextMock.semester,
      course: classContextMock.course,
      program: classContextMock.program,
      pjmk: {
        assignmentId: "40000000-0000-4000-8000-000000000001",
        lecturer: {
          id: "40000000-0000-4000-8000-000000000002",
          nip: "19800001",
          name: options?.pjmkName ?? "drg. R. Aditya, Sp.KG",
          department: "Konservasi",
        },
      },
      lecturers: [
        {
          assignmentId: "40000000-0000-4000-8000-000000000003",
          lecturer: {
            id: "40000000-0000-4000-8000-000000000004",
            nip: "19800002",
            name: options?.pengampuName ?? "drg. Maya Putri, Sp.KG",
            department: "Konservasi",
          },
        },
      ],
    },
    students: options?.students ?? [
      {
        studentId: "50000000-0000-4000-8000-000000000001",
        nim: "042111001",
        name: "Sarah Amanda",
        numericGrade: 88,
        letterGrade: "A",
      },
    ],
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

describe("DhunDocumentScreen", () => {
  it("AC-OP-002.01 renders class context without filters, switches UTS/UAS, refreshes before Print, and downloads with the selected examType", async () => {
    const user = userEvent.setup();
    const initialModel = createDhunModel({ examType: "uas" });

    const refreshedUtsModel = createDhunModel({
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
    const initialModel = createDhunModel({ examType: "uas" });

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

  it("AC-UMUM.03 AC-OP-002.01 retries transient refresh/download failures and syncs updated server props", async () => {
    const user = userEvent.setup();
    const printSpy = vi.fn<() => void>();
    vi.stubGlobal("print", printSpy);

    const onRefresh = vi
      .fn<(request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>>()
      .mockResolvedValueOnce(
        failure("DEPENDENCY_UNAVAILABLE", "Data kelas belum dapat dibaca. Coba lagi."),
      )
      .mockResolvedValueOnce(success(createDhunModel({ examType: "uts" })));

    const initialModel = createDhunModel({ examType: "uas", pengampuName: "drg. Awal" });

    const { rerender } = render(
      <DhunDocumentScreen classId={classId} initialModel={initialModel} onRefresh={onRefresh} />,
    );

    await user.selectOptions(screen.getByLabelText("Jenis ujian"), "uts");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Data kelas belum dapat dibaca. Coba lagi.",
    );

    await user.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("article", { name: "Isi dokumen DHUN" })).toHaveTextContent(
      "Ujian Tengah Semester (UTS)",
    );

    const updatedServerModel = createDhunModel({
      examType: "uas",
      pengampuName: "drg. Pengampu Baru",
    });

    rerender(
      <DhunDocumentScreen
        classId={classId}
        initialExamType="uas"
        initialModel={updatedServerModel}
        onRefresh={onRefresh}
      />,
    );

    expect(screen.getByLabelText("Jenis ujian")).toHaveValue("uas");
    expect(screen.getByRole("article", { name: "Isi dokumen DHUN" })).toHaveTextContent(
      "drg. Pengampu Baru",
    );
  });

  it("AC-OP-002.01 AC-UMUM.03 blocks export while exam refresh is pending and retains download retry after a subsequent failure", async () => {
    const user = userEvent.setup();
    const initialModel = createDhunModel({ examType: "uas" });
    const pendingRefresh = Promise.withResolvers<Result<OperationalDocumentModel>>();

    const onRefresh = vi.fn<
      (request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>
    >(() => pendingRefresh.promise);

    const fetchStub = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json(
          {
            error: {
              code: "DEPENDENCY_UNAVAILABLE",
              message: "Layanan dokumen belum siap. Coba lagi.",
            },
          },
          { status: 503 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array([37, 80, 68, 70]), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": 'attachment; filename="DHUN-UTS_S2-MIKG.pdf"',
          },
        }),
      );

    vi.stubGlobal("fetch", fetchStub);

    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn<(object: Blob | MediaSource) => string>(
      () => "blob:http://localhost/test-dhun-retry",
    );
    URL.revokeObjectURL = vi.fn<(url: string) => void>();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    try {
      render(
        <DhunDocumentScreen classId={classId} initialModel={initialModel} onRefresh={onRefresh} />,
      );

      await user.selectOptions(screen.getByLabelText("Jenis ujian"), "uts");

      expect(screen.getByLabelText("Jenis ujian")).toBeDisabled();
      expect(screen.getByLabelText("Format ekspor")).toBeDisabled();
      expect(screen.getByRole("button", { name: "Print" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
      expect(fetchStub).not.toHaveBeenCalled();

      pendingRefresh.resolve(success(createDhunModel({ examType: "uts" })));

      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Unduh Dokumen" })).toBeEnabled(),
      );

      await user.click(screen.getByRole("button", { name: "Unduh Dokumen" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Layanan dokumen belum siap. Coba lagi.",
      );
      expect(screen.getByRole("button", { name: "Coba lagi" })).toBeEnabled();

      await user.click(screen.getByRole("button", { name: "Coba lagi" }));

      await waitFor(() => expect(fetchStub).toHaveBeenCalledTimes(2));
      expect(screen.queryByRole("alert")).toBeNull();
    } finally {
      URL.createObjectURL = originalCreateObjectUrl;
      URL.revokeObjectURL = originalRevokeObjectUrl;
    }
  });
});
