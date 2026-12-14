"use client";

import { useEffect, useRef, useState } from "react";
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
} from "pdfjs-dist/types/src/pdf";

type AuthorizedPdfPreviewProps = {
  label: string;
  src: string;
  onRendered?: () => void;
};

type PdfLoadState =
  | { src: string; status: "rendering"; doc: PDFDocumentProxy; pageCount: number }
  | { src: string; status: "ready"; doc: PDFDocumentProxy; pageCount: number }
  | { src: string; status: "error"; doc: null; pageCount: 0 };

const PDF_VIEWPORT_SCALE = 1.5;

async function openPdfDocument(
  src: string,
  signal: AbortSignal,
  registerTask: (task: PDFDocumentLoadingTask) => void,
): Promise<PDFDocumentProxy> {
  const response = await fetch(src, { cache: "no-store", signal });
  signal.throwIfAborted();

  if (!response.ok) {
    throw new Error("Failed to read PDF preview blob.");
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  signal.throwIfAborted();

  if (bytes.byteLength === 0) {
    throw new Error("PDF preview payload is empty.");
  }

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  signal.throwIfAborted();

  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
  }

  const loadingTask = pdfjs.getDocument({ data: bytes });
  registerTask(loadingTask);

  return loadingTask.promise;
}

async function renderSinglePage(
  doc: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  outputScale: number,
  isCancelled: () => boolean,
  registerTask: (task: RenderTask) => void,
): Promise<void> {
  const page = await doc.getPage(pageNumber);

  if (isCancelled()) {
    page.cleanup();

    return;
  }

  const viewport = page.getViewport({ scale: PDF_VIEWPORT_SCALE });
  const context = canvas.getContext("2d");

  if (!context) {
    page.cleanup();
    throw new Error("Canvas 2D context is unavailable.");
  }

  canvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
  canvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.maxWidth = "100%";
  canvas.style.height = "auto";

  const renderTask = page.render({
    canvas,
    canvasContext: context,
    viewport,
    transform: outputScale === 1 ? undefined : [outputScale, 0, 0, outputScale, 0, 0],
  });

  registerTask(renderTask);

  try {
    await renderTask.promise;
  } finally {
    page.cleanup();
  }
}

async function renderPdfPages(
  doc: PDFDocumentProxy,
  canvases: Map<number, HTMLCanvasElement>,
  isCancelled: () => boolean,
  registerTask: (task: RenderTask) => void,
): Promise<void> {
  const outputScale = Math.min(window.devicePixelRatio || 1, 2);

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    if (isCancelled()) return;

    const canvas = canvases.get(pageNumber);

    if (!canvas) {
      throw new Error(`Missing PDF preview canvas for page ${pageNumber}.`);
    }

    await renderSinglePage(doc, pageNumber, canvas, outputScale, isCancelled, registerTask);
  }
}

/** Render an authorized PDF URL onto accessible canvas pages using PDF.js. */
export function AuthorizedPdfPreview({
  label,
  src,
  onRendered,
}: AuthorizedPdfPreviewProps): React.JSX.Element {
  const [state, setState] = useState<PdfLoadState | null>(null);
  const canvasRefs = useRef(new Map<number, HTMLCanvasElement>());
  const onRenderedRef = useRef(onRendered);

  useEffect(() => {
    onRenderedRef.current = onRendered;
  }, [onRendered]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    void openPdfDocument(src, controller.signal, (task) => {
      loadingTask = task;
    })
      .then((doc) => {
        if (cancelled) return;

        if (doc.numPages < 1) {
          setState({ src, status: "error", doc: null, pageCount: 0 });

          return;
        }

        setState({ src, status: "rendering", doc, pageCount: doc.numPages });
      })
      .catch(() => {
        if (!cancelled) {
          setState({ src, status: "error", doc: null, pageCount: 0 });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
      void loadingTask?.destroy();
    };
  }, [src]);

  useEffect(() => {
    if (!state || state.src !== src || state.status !== "rendering") return;

    const activeDoc = state.doc;
    let cancelled = false;
    const activeTasks: RenderTask[] = [];

    void renderPdfPages(
      activeDoc,
      canvasRefs.current,
      () => cancelled,
      (task) => activeTasks.push(task),
    )
      .then(() => {
        if (!cancelled) {
          setState({ src, status: "ready", doc: activeDoc, pageCount: activeDoc.numPages });
          onRenderedRef.current?.();
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ src, status: "error", doc: null, pageCount: 0 });
        }
      });

    return () => {
      cancelled = true;

      for (const task of activeTasks) {
        task.cancel();
      }
    };
  }, [src, state]);

  const activeState = state?.src === src ? state : null;

  if (activeState?.status === "error") {
    return (
      <div
        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm font-medium text-rose-900"
        role="alert"
      >
        Pratinjau PDF tidak dapat dirender.
      </div>
    );
  }

  const pageCount = activeState?.pageCount ?? 0;
  const isReady = activeState?.status === "ready";
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index + 1);

  return (
    <>
      {!isReady ? (
        <div
          className="flex min-h-64 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm font-medium text-slate-700"
          role="status"
        >
          Memuat halaman PDF...
        </div>
      ) : null}

      {pageCount > 0 ? (
        <div
          className="max-h-[65vh] space-y-4 overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-4 print:max-h-none print:space-y-0 print:overflow-visible print:border-0 print:bg-white print:p-0"
          hidden={!isReady}
        >
          {pageNumbers.map((pageNumber) => (
            <canvas
              aria-label={`${label}, halaman ${pageNumber}`}
              className="mx-auto block rounded-lg border border-slate-200 bg-white shadow-sm print:max-h-[260mm] print:max-w-full print:break-inside-avoid print:break-after-page print:border-0 print:object-contain print:shadow-none print:last:break-after-auto"
              key={pageNumber}
              ref={(node) => {
                if (node) {
                  canvasRefs.current.set(pageNumber, node);
                } else {
                  canvasRefs.current.delete(pageNumber);
                }
              }}
              role="img"
            />
          ))}
        </div>
      ) : null}
    </>
  );
}
