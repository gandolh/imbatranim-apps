import type { PDFWorker } from "pdfjs-dist";

type Pdfjs = typeof import("pdfjs-dist");

let webWorker: Worker | null = null;
let pdfWorker: PDFWorker | null = null;

export function startPdfjsWorker(): Worker {
  webWorker ??= new Worker(new URL("./pdf.worker.ts", import.meta.url), {
    type: "module",
    name: "pdf.js",
  });
  return webWorker;
}

export function sharedPdfWorker(pdfjs: Pdfjs): PDFWorker {
  pdfWorker ??= pdfjs.PDFWorker.create({
    port: startPdfjsWorker(),
    name: "pdf.js",
  });
  return pdfWorker;
}

let wasmUrl: string | undefined;

export function setPdfjsWasmUrl(url: string | undefined): void {
  wasmUrl = url;
}

export function pdfjsWasmUrl(): string | undefined {
  return wasmUrl;
}

/** Where Liberation Sans is: its URL, or a function that reads it. */
export type TextFontSource = string | (() => Promise<Uint8Array>);

let fontSource: TextFontSource | undefined;

export function setTextFontSource(source: TextFontSource | undefined): void {
  fontSource = source;
}

export function textFontSource(): TextFontSource | undefined {
  return fontSource;
}
