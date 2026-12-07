// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { classContextMock } from "@/modules/classes";
import { FilledGradeFormSection } from "./filled-grade-form-section";

const classId = classContextMock.id;

afterEach(cleanup);

describe("FilledGradeFormSection", () => {
  it("AC-OP-004.01 shows no-saved-grades empty state without retry and disables export controls", () => {
    const { unmount } = render(
      <FilledGradeFormSection
        actionError={null}
        canRetryPreview={false}
        classId={classId}
        hasDownloadRetry={false}
        isRetrying={false}
        model={null}
        onClearError={() => {}}
        onDownloadError={() => {}}
        onPrintRefresh={async () => true}
        onRetry={() => {}}
        previewError={{
          code: "NO_SAVED_GRADES",
          message: "Belum ada nilai tersimpan untuk peserta aktif.",
        }}
      />,
    );

    const section = screen.getByRole("region", { name: "Pratinjau Formulir Nilai Terisi" });
    const status = within(section).getByRole("status");

    expect(status).toHaveTextContent("Belum ada nilai tersimpan untuk peserta aktif.");
    expect(within(section).queryByRole("button", { name: "Coba lagi" })).toBeNull();
    expect(
      within(section).queryByRole("article", { name: "Isi dokumen Formulir Nilai Terisi" }),
    ).toBeNull();
    expect(within(section).getByLabelText("Format ekspor")).toBeDisabled();
    expect(within(section).getByRole("button", { name: "Print" })).toBeDisabled();
    expect(within(section).getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();

    unmount();

    render(
      <FilledGradeFormSection
        actionError={null}
        canRetryPreview={false}
        classId={classId}
        hasDownloadRetry={false}
        isRetrying={false}
        model={null}
        onClearError={() => {}}
        onDownloadError={() => {}}
        onPrintRefresh={async () => true}
        onRetry={() => {}}
        previewError={{
          code: "EMPTY_ROSTER",
          message: "Kelas belum memiliki peserta aktif.",
        }}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Kelas belum memiliki peserta aktif.");
    expect(screen.queryByRole("button", { name: "Coba lagi" })).toBeNull();
    expect(screen.getByRole("button", { name: "Print" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Unduh Dokumen" })).toBeDisabled();
  });
});
