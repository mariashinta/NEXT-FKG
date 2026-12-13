// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DocumentRequest, OperationalDocumentModel } from "@/modules/operational-documents";
import { failure, success, type Result } from "@/modules/shared";
import { DhunDocumentScreen } from "./dhun-document-screen";
import { createDhunScreenTestModel, dhunTestClassId as classId } from "./dhun-screen-test-fixtures";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

describe("DhunDocumentScreen retries", () => {
  it("AC-UMUM.03 AC-OP-002.01 retries a failed preview refresh and syncs updated server props", async () => {
    const user = userEvent.setup();
    const printSpy = vi.fn<() => void>();
    vi.stubGlobal("print", printSpy);

    const onRefresh = vi
      .fn<(request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>>()
      .mockResolvedValueOnce(
        failure("DEPENDENCY_UNAVAILABLE", "Data kelas belum dapat dibaca. Coba lagi."),
      )
      .mockResolvedValueOnce(success(createDhunScreenTestModel({ examType: "uts" })));

    const initialModel = createDhunScreenTestModel({
      examType: "uas",
      pengampuName: "drg. Awal",
    });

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

    const updatedServerModel = createDhunScreenTestModel({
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
    const initialModel = createDhunScreenTestModel({ examType: "uas" });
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

      pendingRefresh.resolve(success(createDhunScreenTestModel({ examType: "uts" })));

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

  it("AC-OP-002.01 AC-OP-002.03 AC-UMUM.03 retries Print refresh for selected UTS examType and recovers from initial load failure", async () => {
    const user = userEvent.setup();
    const printedSnapshots: string[] = [];

    vi.stubGlobal("print", () => {
      const article = screen.getByRole("article", { name: "Isi dokumen DHUN" });
      printedSnapshots.push(article.textContent ?? "");
    });

    const onRefresh = vi
      .fn<(request: DocumentRequest) => Promise<Result<OperationalDocumentModel>>>()
      .mockResolvedValueOnce(
        success(createDhunScreenTestModel({ examType: "uts", pengampuName: "drg. Awal" })),
      )
      .mockResolvedValueOnce(
        failure("DEPENDENCY_UNAVAILABLE", "Data kelas belum dapat dibaca. Coba lagi."),
      )
      .mockResolvedValueOnce(
        success(
          createDhunScreenTestModel({
            examType: "uts",
            pengampuName: "drg. Pengampu Segar",
          }),
        ),
      )
      .mockResolvedValueOnce(
        success(
          createDhunScreenTestModel({
            examType: "uas",
            pengampuName: "drg. Pulih Awal",
          }),
        ),
      );

    const { unmount } = render(
      <DhunDocumentScreen
        classId={classId}
        initialModel={createDhunScreenTestModel({ examType: "uas", pengampuName: "drg. Awal" })}
        onRefresh={onRefresh}
      />,
    );

    await user.selectOptions(screen.getByLabelText("Jenis ujian"), "uts");
    await user.click(screen.getByRole("button", { name: "Print" }));

    expect(printedSnapshots).toHaveLength(0);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Data kelas belum dapat dibaca. Coba lagi.",
    );

    await user.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(onRefresh).toHaveBeenLastCalledWith({ classId, kind: "dhun", examType: "uts" });
    expect(printedSnapshots).toHaveLength(1);
    expect(printedSnapshots[0]).toContain("Ujian Tengah Semester (UTS)");
    expect(printedSnapshots[0]).toContain("drg. Pengampu Segar");
    expect(screen.queryByRole("alert")).toBeNull();

    unmount();

    render(
      <DhunDocumentScreen
        classId={classId}
        initialError={{
          code: "DEPENDENCY_UNAVAILABLE",
          message: "Data kelas belum dapat dibaca. Coba lagi.",
        }}
        initialModel={null}
        onRefresh={onRefresh}
      />,
    );

    expect(screen.queryByRole("region", { name: "Identitas kelas" })).toBeNull();
    expect(screen.queryByRole("article", { name: "Isi dokumen DHUN" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(onRefresh).toHaveBeenLastCalledWith({ classId, kind: "dhun", examType: "uas" });
    expect(screen.getByRole("region", { name: "Identitas kelas" })).toBeVisible();
    expect(screen.getByRole("article", { name: "Isi dokumen DHUN" })).toHaveTextContent(
      "drg. Pulih Awal",
    );
  });
});
