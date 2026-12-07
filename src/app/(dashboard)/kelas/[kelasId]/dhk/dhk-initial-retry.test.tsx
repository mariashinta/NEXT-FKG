// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classContextMock } from "@/modules/classes";
import { success, type Result } from "@/modules/shared";
import { DhkDocumentScreen } from "./dhk-document-screen";
import type { DhkDocumentModel } from "./use-dhk-document-state";

const recoveredDhkModel: DhkDocumentModel = {
  kind: "dhk",
  meetingCount: 16,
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
        name: "drg. PJMK Pulih",
        department: "Konservasi",
      },
    },
    lecturers: [],
  },
  students: [
    { studentId: "50000000-0000-4000-8000-000000000001", nim: "042111001", name: "Sarah Amanda" },
  ],
};

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe("DhkDocumentScreen initial load retry", () => {
  it("AC-OP-001.01 AC-UMUM.03 retries the bound refresh action with no extra request after an initial load failure", async () => {
    const user = userEvent.setup();

    const onRefresh = vi
      .fn<() => Promise<Result<DhkDocumentModel>>>()
      .mockResolvedValueOnce(success(recoveredDhkModel));

    render(
      <DhkDocumentScreen
        classId={classContextMock.id}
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
