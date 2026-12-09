// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { PDFWorker } from "pdfjs-dist/legacy/build/pdf.mjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArchivePdfPreview } from "./archive-pdf-preview";
import {
  createMinimalTestPdfBytes,
  stubArchivePdfCanvasContext,
} from "./class-archive-test-fixtures";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  cleanup();
});

describe("ArchivePdfPreview", () => {
  it("AC-AR-004.02 renders a PDF blob URL onto a labelled canvas page using PDF.js", async () => {
    const pdfBytes = createMinimalTestPdfBytes();

    const calls = stubArchivePdfCanvasContext((implementation) => {
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(implementation);
    });

    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(
        async () =>
          new Response(new Uint8Array(pdfBytes), {
            status: 200,
            headers: { "Content-Type": "application/pdf" },
          }),
      ),
    );

    render(<ArchivePdfPreview label="Pratinjau PDF DHK_v1.pdf" src="blob:https://127.0.0.1/dhk" />);

    const pageCanvas = await screen.findByRole("img", {
      name: "Pratinjau PDF DHK_v1.pdf, halaman 1",
    });

    expect(pageCanvas.tagName).toBe("CANVAS");
    expect(pageCanvas).toBeVisible();
    expect(calls.some((entry) => entry.startsWith("fillRect:"))).toBe(true);
  });

  it("AC-AR-004.02 displays an alert when the PDF payload cannot be parsed or rendered", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(
        async () =>
          new Response(new TextEncoder().encode("not-a-pdf"), {
            status: 200,
            headers: { "Content-Type": "application/pdf" },
          }),
      ),
    );

    render(
      <ArchivePdfPreview label="Pratinjau PDF DHK_Rusak.pdf" src="blob:https://127.0.0.1/bad" />,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Pratinjau PDF tidak dapat dirender.",
    );
  });

  it("AC-AR-004.02 does not start a PDF.js worker if unmounted before the blob read resolves", async () => {
    const pdfBytes = createMinimalTestPdfBytes();
    const createWorkerSpy = vi.spyOn(PDFWorker, "create");
    let resolveFetch: ((response: Response) => void) | undefined;
    let passedSignal: AbortSignal | null | undefined;

    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>((_input, init) => {
        passedSignal = init?.signal;

        return new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        });
      }),
    );

    const { unmount } = render(
      <ArchivePdfPreview label="Pratinjau PDF DHK_v1.pdf" src="blob:https://127.0.0.1/dhk" />,
    );

    expect(resolveFetch).toBeDefined();

    unmount();

    resolveFetch?.(
      new Response(new Uint8Array(pdfBytes), {
        status: 200,
        headers: { "Content-Type": "application/pdf" },
      }),
    );

    await new Promise((resolve) => {
      setTimeout(resolve, 60);
    });

    expect(createWorkerSpy).not.toHaveBeenCalled();
    expect(passedSignal?.aborted).toBe(true);
  });
});
