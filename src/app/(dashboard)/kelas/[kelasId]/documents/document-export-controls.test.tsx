// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DocumentRequest } from "@/modules/operational-documents";
import type { ApiError } from "@/modules/shared";
import { DocumentExportControls } from "./document-export-controls";

const classId = "11111111-1111-4111-8111-111111111111";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

async function renderDownloadForm(request: DocumentRequest) {
  const user = userEvent.setup();
  const rendered = render(<DocumentExportControls disabled={false} request={request} />);
  const form = screen.getByRole("form", { name: "Unduh dokumen" });

  await user.selectOptions(screen.getByLabelText("Format ekspor"), "xlsx");

  return { form, unmount: rendered.unmount };
}

describe("DocumentExportControls", () => {
  it("review F2 serializes the selected UTS exam type", async () => {
    const { form, unmount } = await renderDownloadForm({ classId, kind: "dhun", examType: "uts" });

    expect(form).toHaveAttribute("action", `/api/classes/${classId}/documents/dhun`);
    expect(form).toHaveAttribute("method", "get");
    expect(form).toHaveFormValues({ format: "xlsx", examType: "uts" });

    unmount();
  });

  it("review F2 serializes the selected UAS exam type", async () => {
    const { form, unmount } = await renderDownloadForm({ classId, kind: "dhun", examType: "uas" });

    expect(form).toHaveAttribute("action", `/api/classes/${classId}/documents/dhun`);
    expect(form).toHaveAttribute("method", "get");
    expect(form).toHaveFormValues({ format: "xlsx", examType: "uas" });

    unmount();
  });

  it("review F2 keeps the DHK download URL without an exam type", async () => {
    const { form, unmount } = await renderDownloadForm({ classId, kind: "dhk" });

    expect(form).toHaveAttribute("action", `/api/classes/${classId}/documents/dhk`);
    expect(form).toHaveAttribute("method", "get");
    expect(form).toHaveFormValues({ format: "xlsx" });
    expect(form.querySelector('[name="examType"]')).toBeNull();

    unmount();
  });

  it("AC-OP-001.02 AC-OP-001.05 awaits onBeforePrint and skips window.print when refused", async () => {
    const user = userEvent.setup();
    const events: string[] = [];

    vi.stubGlobal("print", () => {
      events.push("window.print");
    });

    const deferredBeforePrint = Promise.withResolvers<boolean>();

    const onBeforePrint = vi.fn<() => Promise<boolean>>(() => {
      events.push("onBeforePrint:start");

      return deferredBeforePrint.promise;
    });

    const { rerender } = render(
      <DocumentExportControls
        disabled={false}
        onBeforePrint={onBeforePrint}
        request={{ classId, kind: "dhk" }}
      />,
    );

    const printClick = user.click(screen.getByRole("button", { name: "Print" }));

    await waitFor(() => expect(onBeforePrint).toHaveBeenCalledTimes(1));
    expect(events).toEqual(["onBeforePrint:start"]);

    deferredBeforePrint.resolve(false);
    await printClick;
    expect(events).toEqual(["onBeforePrint:start"]);

    const allowBeforePrint = vi.fn<() => Promise<boolean>>(async () => {
      events.push("allowBeforePrint");

      return true;
    });

    rerender(
      <DocumentExportControls
        disabled={false}
        onBeforePrint={allowBeforePrint}
        request={{ classId, kind: "dhk" }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Print" }));
    expect(events).toEqual(["onBeforePrint:start", "allowBeforePrint", "window.print"]);
  });

  it("AC-OP-001.02 fetches the selected document format and saves the attachment", async () => {
    const user = userEvent.setup();

    const request = vi.fn<typeof fetch>(
      async () =>
        new Response(new Uint8Array([80, 75, 3, 4]), {
          status: 200,
          headers: {
            "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition":
              "attachment; filename=\"DHK_S2-MIKG_Ascii-Fallback.xlsx\"; filename*=UTF-8''DHK_S2-MIKG_Klinik%20%E2%80%94%20Test.xlsx",
          },
        }),
    );

    vi.stubGlobal("fetch", request);

    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn<(object: Blob | MediaSource) => string>(
      () => "blob:http://localhost/test-dhk",
    );
    URL.revokeObjectURL = vi.fn<(url: string) => void>();

    const clickedLinks: Array<{ href: string; download: string }> = [];

    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function recordClick(
      this: HTMLAnchorElement,
    ) {
      clickedLinks.push({ href: this.href, download: this.download });
    });

    try {
      const onDownloadSuccess = vi.fn<() => void>();

      render(
        <DocumentExportControls
          disabled={false}
          onDownloadSuccess={onDownloadSuccess}
          request={{ classId, kind: "dhk" }}
        />,
      );

      await user.selectOptions(screen.getByLabelText("Format ekspor"), "xlsx");
      await user.click(screen.getByRole("button", { name: "Unduh Dokumen" }));

      expect(request).toHaveBeenCalledWith(
        `/api/classes/${classId}/documents/dhk?format=xlsx`,
        expect.objectContaining({ cache: "no-store" }),
      );
      expect(clickedLinks).toEqual([
        {
          href: "blob:http://localhost/test-dhk",
          download: "DHK_S2-MIKG_Klinik \u2014 Test.xlsx",
        },
      ]);
      expect(onDownloadSuccess).toHaveBeenCalledTimes(1);
    } finally {
      URL.createObjectURL = originalCreateObjectUrl;
      URL.revokeObjectURL = originalRevokeObjectUrl;
    }
  });

  it("AC-OP-001.05 AC-UMUM.03 reports server download errors and supports retry", async () => {
    const user = userEvent.setup();

    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "DEPENDENCY_UNAVAILABLE", message: "Data kelas belum dapat dibaca." } },
          { status: 503 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "EMPTY_ROSTER", message: "Kelas belum memiliki peserta aktif." } },
          { status: 422 },
        ),
      );

    vi.stubGlobal("fetch", request);

    const errors: Array<ApiError & { retry: () => void }> = [];

    render(
      <DocumentExportControls
        disabled={false}
        onDownloadError={(error, retry) => errors.push({ ...error, retry })}
        request={{ classId, kind: "dhk" }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Unduh Dokumen" }));

    await waitFor(() => expect(errors).toHaveLength(1));
    expect(errors[0]).toMatchObject({
      code: "DEPENDENCY_UNAVAILABLE",
      message: "Data kelas belum dapat dibaca.",
    });

    errors[0]?.retry();

    await waitFor(() => expect(errors).toHaveLength(2));
    expect(errors[1]).toMatchObject({
      code: "EMPTY_ROSTER",
      message: "Kelas belum memiliki peserta aktif.",
    });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("AC-OP-002.01 renders exam type choices for DHUN and notifies changes", async () => {
    const user = userEvent.setup();
    const onExamTypeChange = vi.fn<(examType: "uas" | "uts") => void>();

    render(
      <DocumentExportControls
        disabled={false}
        onExamTypeChange={onExamTypeChange}
        request={{ classId, kind: "dhun", examType: "uas" }}
      />,
    );

    const examSelect = screen.getByLabelText("Jenis ujian");
    expect(examSelect).toHaveValue("uas");
    expect(screen.getByRole("option", { name: "Ujian Akhir Semester (UAS)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Ujian Tengah Semester (UTS)" })).toBeInTheDocument();

    await user.selectOptions(examSelect, "uts");

    expect(onExamTypeChange).toHaveBeenCalledWith("uts");
  });
});
