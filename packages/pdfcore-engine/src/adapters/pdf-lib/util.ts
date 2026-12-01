import { PDFDocument } from "pdf-lib";
import type { PdfBytes } from "../../api/types.js";

export async function copyPagesInto(
  dest: PDFDocument,
  src: PDFDocument,
  indices: number[],
): Promise<PDFDocument> {
  const copied = await dest.copyPages(src, indices);
  for (const page of copied) dest.addPage(page);
  return dest;
}

export async function subsetToBytes(
  src: PDFDocument,
  indices: number[],
): Promise<PdfBytes> {
  const out = await PDFDocument.create();
  await copyPagesInto(out, src, indices);
  return out.save();
}
