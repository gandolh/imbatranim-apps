import type { PDFDocumentProxy, PDFDocumentLoadingTask } from "pdfjs-dist";
import type { Render } from "../../capabilities/Render.js";
import { PdfEngineError } from "../../api/errors.js";
import type {
  PageViewport,
  PdfBytes,
  RenderOptions,
  RenderResult,
  RenderTarget,
} from "../../api/types.js";
import { loadPdfjsTask } from "./document.js";

export class PdfjsRender implements Render {
  readonly #bytes: PdfBytes;
  #task: PDFDocumentLoadingTask | undefined;

  constructor(bytes: PdfBytes) {
    this.#bytes = bytes;
  }

  async pageCount(): Promise<number> {
    const doc = await this.#document();
    return doc.numPages;
  }

  async page(
    page: number,
    target: RenderTarget,
    opts?: RenderOptions,
  ): Promise<RenderResult> {
    const doc = await this.#document();
    if (page < 1 || page > doc.numPages) {
      throw new PdfEngineError(
        `Render.page: page ${page} out of range (document has ${doc.numPages} page(s)).`,
      );
    }
    const pdfPage = await doc.getPage(page);
    const viewport = pdfPage.getViewport({
      scale: opts?.scale ?? 1,
      rotation: opts?.rotation,
    });

    const ctx = target.getContext("2d");
    if (!ctx) {
      throw new PdfEngineError("Render.page: target has no 2d context.");
    }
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
    if (page < 1 || page > doc.numPages) {
      throw new PdfEngineError(
        `Render.viewport: page ${page} out of range (document has ${doc.numPages} page(s)).`,
      );
    }
    const pdfPage = await doc.getPage(page);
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

  dispose(): void {
    void this.#task?.destroy();
    this.#task = undefined;
  }

  async #document(): Promise<PDFDocumentProxy> {
    if (this.#task) return this.#task.promise;
    this.#task = await loadPdfjsTask(this.#bytes);
    return this.#task.promise;
  }
}
