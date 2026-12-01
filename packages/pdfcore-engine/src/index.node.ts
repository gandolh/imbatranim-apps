import { PdfDoc } from "./api/PdfDoc.js";
import type { PdfBytes } from "./api/types.js";
import { registerPlatform } from "./platform/registry.js";
import { platform } from "./platform/node.js";

registerPlatform(platform);

export * from "./index.shared.js";

export function loadPdf(bytes: PdfBytes): Promise<PdfDoc> {
  return PdfDoc.load(bytes, platform);
}
