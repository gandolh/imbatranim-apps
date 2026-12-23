import { PdfDoc } from "./api/PdfDoc.js";
import type { PdfBytes } from "./api/types.js";
import { registerPlatform } from "./platform/registry.js";
import { platform } from "./platform/browser.js";

registerPlatform(platform);

export * from "./index.shared.js";

export { configureWorker } from "./adapters/pdfjs/worker.browser.js";

export function loadPdf(bytes: PdfBytes): Promise<PdfDoc> {
  return PdfDoc.load(bytes, platform);
}

export {
  buildTextLayer,
  toViewTransform,
  layoutTextItems,
  layoutHighlightRects,
} from "./browser/text-layer.js";
export type {
  BuildTextLayerOptions,
  TextLayerHandle,
  TextSpanLayout,
  DomElementLike,
  DomStyleLike,
  DomDocumentLike,
} from "./browser/text-layer.js";

export {
  layoutTextBox,
  prepareTextBox,
  TEXT_BOX_LEADING,
  TEXT_BOX_PADDING,
} from "./adapters/pdf-lib/text-font.js";
