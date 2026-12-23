import { readFile } from "node:fs/promises";
import { PdfDoc } from "./api/PdfDoc.js";
import type { PdfBytes } from "./api/types.js";
import { registerPlatform } from "./platform/registry.js";
import { platform } from "./platform/node.js";
import { setTextFontSource } from "./browser/pdf-worker.js";

registerPlatform(platform);
setTextFontSource(() =>
  readFile(new URL("../fonts/LiberationSans-Regular.ttf", import.meta.url)),
);

export * from "./index.shared.js";

export function loadPdf(bytes: PdfBytes): Promise<PdfDoc> {
  return PdfDoc.load(bytes, platform);
}
