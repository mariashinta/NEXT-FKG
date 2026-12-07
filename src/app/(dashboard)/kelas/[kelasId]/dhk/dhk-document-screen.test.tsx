// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import type { DhkDocumentModel } from "./use-dhk-document-state";
import { failure, success, type Result } from "@/modules/shared";
import { DhkDocumentScreen } from "./dhk-document-screen";

const classId = classContextMock.id;

function createModel(options?: {
  students?: Array<{ studentId: string; nim: string; name: string }>;
  pjmkName?: string;
  pjmkNip?: string;
}): DhkDocumentModel {
  return {
    kind: "dhk",
    meetingCount: 16,
    context: {
      id: classContextMock.id,
      name: classContextMock.name,
      cohortYear: classContextMock.cohortYear,
      semester: classContextMock.semester,
      course: classContextMock.course,
      program: classContextMock.program,
      pjmk: options?.pjmkName
        ? {
            assignmentId: "40000000-0000-4000-8000-000000000001",
            lecturer: {
              id: "40000000-0000-4000-8000-000000000002",
              nip: options.pjmkNip ?? "19800001",
              name: options.pjmkName,
              department: "Konservasi",
            },
          }
        : null,
      lecturers: [],
    },
    students: options?.students ?? [
      { studentId: "50000000-0000-4000-8000-000000000001", nim: "042111001", name: "Sarah Amanda" },
    ],
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

describe("DhkDocumentScreen", () => {
  it("AC-OP-001.01 AC-OP-001.04 AC-KL-002.04 AC-KL-003.05 refreshes roster and PJMK in DOM before window.print runs", async () => {
    const user = userEvent.setup();
    const initialModel = createModel({ pjmkName: "drg. PJMK Lama", pjmkNip: "19800001" });

    const refreshedModel = createModel({
      pjmkName: "drg. PJMK Baru",
      pjmkNip: "19800009",
      students: [
        {
          studentId: "50000000-0000-4000-8000-000000000001",
          nim: "042111001",
          name: "Sarah Amanda",
        },
        {
          studentId: "50000000-0000-4000-8000-000000000002",
          nim: "042111002",
          name: "Mahasiswa Baru",
        },
      ],
    });

    const printedSnapshots: string[] = [];

    vi.stubGlobal("print", () => {
      const article = screen.getByRole("article", { name: "Isi dokumen DHK" });
      printedSnapshots.push(article.textContent ?? "");
    });

    const onRefresh = vi.fn<() => Promise<Result<DhkDocumentModel>>>(async () =>
      success(refreshedModel),
    );

    render(
      <DhkDocumentScreen classId={classId} initialModel={initialModel} onRefresh={onRefresh} />,
    );

    expect(screen.getByRole("article", { name: "Isi dokumen DHK" })).toHaveTextContent(
      "drg. PJMK Lama",
    );

    await user.click(screen.getByRole("button", { name: "Print" }));

    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(printedSnapshots).toHaveLength(1);
    expect(printedSnapshots[0]).toContain("drg. PJMK Baru");
    expect(printedSnapshots[0]).toContain("NIP: 19800009");
    expect(printedSnapshots[0]).toContain("Mahasiswa Baru");
    expect(printedSnapshots[0]).not.toContain("drg. PJMK Lama");
  });

  it("AC-OP-001.05 clears stale preview and refuses Print or download when roster becomes empty", async () => {
    const user = userEvent.setup();
    const printSpy = vi.fn<() => void>();
    vi.stubGlobal("print", printSpy);

    const onRefresh = vi.fn<() => Promise<Result<DhkDocumentModel>>>(async () =>
      failure<DhkDocumentModel>("EMPTY_ROSTER", "Kelas belum memiliki peserta aktif."),
    );

    const { unmount } = render(
      <DhkDocumentScreen
        classId={classId}
        initialModel={createModel({ pjmkName: "drg. PJMK Lama" })}
        onRefresh={onRefresh}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Print" }));

    expect(printSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole("article", { name: "Isi dokumen DHK" })).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("Kelas belum memiliki peserta aktif.");
    expect(screen.getByLabelText("Format ekspor")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Print" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();

    unmount();

    const fetchStub = vi.fn<typeof fetch>(async () =>
      Response.json(
        { error: { code: "EMPTY_ROSTER", message: "Kelas belum memiliki peserta aktif." } },
        { status: 422 },
      ),
    );

    vi.stubGlobal("fetch", fetchStub);

    render(
      <DhkDocumentScreen
        classId={classId}
        initialModel={createModel({ pjmkName: "drg. PJMK Lama" })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Unduh Dokumen" }));

    expect(screen.queryByRole("article", { name: "Isi dokumen DHK" })).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("Kelas belum memiliki peserta aktif.");
    expect(screen.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
  });

  it("AC-UMUM.03 offers retry when Print refresh or download fails with transient errors", async () => {
    const user = userEvent.setup();
    const printSpy = vi.fn<() => void>();
    vi.stubGlobal("print", printSpy);

    const onRefresh = vi
      .fn<() => Promise<Result<DhkDocumentModel>>>()
      .mockResolvedValueOnce(
        failure("DEPENDENCY_UNAVAILABLE", "Data kelas belum dapat dibaca. Coba lagi."),
      )
      .mockResolvedValueOnce(success(createModel({ pjmkName: "drg. PJMK Pulih" })));

    const { unmount } = render(
      <DhkDocumentScreen
        classId={classId}
        initialModel={createModel({ pjmkName: "drg. PJMK Awal" })}
        onRefresh={onRefresh}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Print" }));

    expect(printSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Data kelas belum dapat dibaca. Coba lagi.",
    );

    await user.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("article", { name: "Isi dokumen DHK" })).toHaveTextContent(
      "drg. PJMK Pulih",
    );

    unmount();

    const fetchStub = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "INTERNAL_ERROR", message: "Dokumen belum dapat dibuat. Coba lagi." } },
          { status: 500 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array([37, 80, 68, 70]), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": 'attachment; filename="DHK_Test.pdf"',
          },
        }),
      );

    vi.stubGlobal("fetch", fetchStub);

    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn<(object: Blob | MediaSource) => string>(
      () => "blob:http://localhost/retry-dhk",
    );
    URL.revokeObjectURL = vi.fn<(url: string) => void>();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    try {
      render(
        <DhkDocumentScreen
          classId={classId}
          initialModel={createModel({ pjmkName: "drg. PJMK Awal" })}
        />,
      );

      await user.click(screen.getByRole("button", { name: "Unduh Dokumen" }));

      expect(screen.getByRole("alert")).toHaveTextContent("Dokumen belum dapat dibuat. Coba lagi.");

      await user.click(screen.getByRole("button", { name: "Coba lagi" }));

      expect(fetchStub).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("alert")).toBeNull();
    } finally {
      URL.createObjectURL = originalCreateObjectUrl;
      URL.revokeObjectURL = originalRevokeObjectUrl;
    }
  });

  it("AC-OP-001.04 AC-KL-002.04 AC-KL-003.05 updates preview when server props change across navigations", () => {
    const initialModel = createModel({ pjmkName: "drg. PJMK Lama", pjmkNip: "19800001" });

    const nextModel = createModel({
      pjmkName: "drg. PJMK Baru",
      pjmkNip: "19800009",
      students: [
        {
          studentId: "50000000-0000-4000-8000-000000000001",
          nim: "042111001",
          name: "Sarah Amanda",
        },
        {
          studentId: "50000000-0000-4000-8000-000000000002",
          nim: "042111002",
          name: "Mahasiswa Baru",
        },
      ],
    });

    const { rerender } = render(
      <DhkDocumentScreen classId={classId} initialModel={initialModel} />,
    );

    expect(screen.getByRole("article", { name: "Isi dokumen DHK" })).toHaveTextContent(
      "drg. PJMK Lama",
    );

    rerender(<DhkDocumentScreen classId={classId} initialModel={nextModel} />);

    const updated = screen.getByRole("article", { name: "Isi dokumen DHK" });
    expect(updated).toHaveTextContent("drg. PJMK Baru");
    expect(updated).toHaveTextContent("Mahasiswa Baru");
  });

  it("AC-OP-001.01 AC-UMUM.03 retries the bound refresh action with no extra request after an initial load failure", async () => {
    const user = userEvent.setup();

    const onRefresh = vi
      .fn<() => Promise<Result<DhkDocumentModel>>>()
      .mockResolvedValueOnce(success(createModel({ pjmkName: "drg. PJMK Pulih" })));

    render(
      <DhkDocumentScreen
        classId={classId}
        initialError={{
          code: "DEPENDENCY_UNAVAILABLE",
          message: "Data kelas belum dapat dibaca. Coba lagi.",
        }}
        initialModel={null}
        onRefresh={onRefresh}
      />,
    );

    expect(screen.queryByRole("article", { name: "Isi dokumen DHK" })).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Data kelas belum dapat dibaca. Coba lagi.",
    );

    await user.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onRefresh).toHaveBeenCalledWith();
    expect(screen.getByRole("article", { name: "Isi dokumen DHK" })).toHaveTextContent(
      "drg. PJMK Pulih",
    );
  });
});
