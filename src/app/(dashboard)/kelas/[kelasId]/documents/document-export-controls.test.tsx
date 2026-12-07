// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { DocumentRequest } from "@/modules/operational-documents";
import { DocumentExportControls } from "./document-export-controls";

const classId = "11111111-1111-4111-8111-111111111111";

afterEach(cleanup);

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
});
