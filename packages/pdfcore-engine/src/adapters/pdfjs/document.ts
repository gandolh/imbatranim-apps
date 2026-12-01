import type {
  PDFDocumentProxy,
  PDFDocumentLoadingTask,
  PDFWorker,
} from "pdfjs-dist";
import type { PdfBytes } from "../../api/types.js";
import { pdfjsWasmUrl, sharedPdfWorker } from "../../browser/pdf-worker.js";

type Pdfjs = typeof import("pdfjs-dist");

let backendPromise: Promise<Pdfjs> | undefined;

export function getPdfjs(): Promise<Pdfjs> {
  if (!backendPromise) {
    backendPromise = import("#pdfjs");
  }
  return backendPromise;
}

export async function loadPdfjsDocument(
  bytes: PdfBytes,
): Promise<PDFDocumentProxy> {
  return (await loadPdfjsTask(bytes)).promise;
}

export async function loadPdfjsTask(
  bytes: PdfBytes,
): Promise<PDFDocumentLoadingTask> {
  const pdfjs = await getPdfjs();
  const data = new Uint8Array(bytes);
  return pdfjs.getDocument({
    data,
    worker: browserWorker(pdfjs),
    wasmUrl: pdfjsWasmUrl(),
  });
}

function browserWorker(pdfjs: Pdfjs): PDFWorker | undefined {
  if (typeof Worker !== "function" || pdfjs.GlobalWorkerOptions.workerSrc) {
    return undefined;
  }
  return sharedPdfWorker(pdfjs);
}

export async function withPdfjsDoc<T>(
  bytes: PdfBytes,
  fn: (doc: PDFDocumentProxy) => Promise<T>,
): Promise<T> {
  const task = await loadPdfjsTask(bytes);
  try {
    return await fn(await task.promise);
  } finally {
    void task.destroy();
  }
}
