import { installMapGetOrInsert } from "@imbatranim/ui";
import { setPdfjsWasmUrl, setTextFontSource, sharedPdfWorker, startPdfjsWorker } from "@pdfcore/engine/worker";
// `no-inline`: library mode would put the font, base64, in this chunk. The licence is imported to ship beside it.
import textFontUrl from "@pdfcore/engine/fonts/LiberationSans-Regular.ttf?url&no-inline";
import "@pdfcore/engine/fonts/LiberationSans-LICENSE.txt?url&no-inline";
import pdfjsWasmDir from "virtual:pdfjs-wasm-dir";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import type { PageViewport, Platform, Render, RenderOptions, RenderResult, RenderTarget } from "@pdfcore/engine";

type Pdfjs = typeof import("pdfjs-dist");

let pdfjsPromise: Promise<Pdfjs> | null = null;

export function warmUpPdfjs(): Promise<Pdfjs> {
  if (!pdfjsPromise) {
    startPdfjsWorker();
    setPdfjsWasmUrl(pdfjsWasmDir);
    setTextFontSource(textFontUrl);
    installMapGetOrInsert();
    const loading = import("pdfjs-dist");
    pdfjsPromise = loading;
    loading.catch(() => {
      if (pdfjsPromise === loading) pdfjsPromise = null;
    });
  }
  return pdfjsPromise;
}

async function loadTask(bytes: Uint8Array): Promise<PDFDocumentLoadingTask> {
  const lib = await warmUpPdfjs();
  return lib.getDocument({
    data: bytes.slice(),
    worker: sharedPdfWorker(lib),
    wasmUrl: pdfjsWasmDir,
  });
}

export class PageRender implements Render {
  readonly bytes: Uint8Array;
  #task: PDFDocumentLoadingTask | undefined;

  constructor(bytes: Uint8Array, task?: PDFDocumentLoadingTask) {
    this.bytes = bytes;
    this.#task = task;
  }

  async pageCount(): Promise<number> {
    return (await this.#document()).numPages;
  }

  async page(page: number, target: RenderTarget, opts?: RenderOptions): Promise<RenderResult> {
    const doc = await this.#document();
    const pdfPage = await doc.getPage(checkPage(doc, page, "Render.page"));
    const viewport = pdfPage.getViewport({ scale: opts?.scale ?? 1, rotation: opts?.rotation });
    const ctx = target.getContext("2d");
    if (!ctx) throw new Error("Render.page: target has no 2d context.");
    target.width = Math.ceil(viewport.width);
    target.height = Math.ceil(viewport.height);
    await pdfPage.render({
      canvas: target as never,
      canvasContext: ctx as never,
      viewport,
    }).promise;
    return { width: target.width, height: target.height };
  }

  async viewport(page: number, opts?: RenderOptions): Promise<PageViewport> {
    const doc = await this.#document();
    const pdfPage = await doc.getPage(checkPage(doc, page, "Render.viewport"));
    const scale = opts?.scale ?? 1;
    const vp = pdfPage.getViewport({ scale, rotation: opts?.rotation });
    const base = pdfPage.getViewport({ scale: 1, rotation: 0 });
    return {
      width: vp.width,
      height: vp.height,
      pageWidth: base.width,
      pageHeight: base.height,
      scale,
      rotation: vp.rotation,
    };
  }

  async pageSizes(): Promise<{ w: number; h: number }[]> {
    const doc = await this.#document();
    const pages = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)));
    return pages.map((p) => {
      const vp = p.getViewport({ scale: 1 });
      return { w: vp.width, h: vp.height };
    });
  }

  dispose(): void {
    void this.#task?.destroy();
    this.#task = undefined;
  }

  async #document(): Promise<PDFDocumentProxy> {
    if (!this.#task) this.#task = await loadTask(this.bytes);
    return this.#task.promise;
  }
}

function checkPage(doc: PDFDocumentProxy, page: number, what: string): number {
  if (page < 1 || page > doc.numPages) {
    throw new Error(`${what}: page ${page} out of range (document has ${doc.numPages} page(s)).`);
  }
  return page;
}

export type FirstPage = {
  render: PageRender;
  pageCount: number;
  size: { w: number; h: number };
};

export async function openFirstPage(bytes: Uint8Array): Promise<FirstPage> {
  const task = await loadTask(bytes);
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const vp = page.getViewport({ scale: 1 });
    return {
      render: new PageRender(bytes, task),
      pageCount: doc.numPages,
      size: { w: vp.width, h: vp.height },
    };
  } catch (err) {
    void task.destroy();
    throw err;
  }
}

export function readerPlatform(first: PageRender): Platform {
  return {
    name: "browser",
    createRender: (bytes) => (bytes === first.bytes ? first : new PageRender(bytes)),
  };
}
