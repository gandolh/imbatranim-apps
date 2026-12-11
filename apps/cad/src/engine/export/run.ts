import { CadDocument } from "../model/document";
import type { ExportRequest } from "./types";
import { exportPdf } from "./pdf";
import { exportSvg } from "./svg";

export async function runExport(req: ExportRequest): Promise<Uint8Array> {
  const doc = new CadDocument(req.drawing);
  return req.kind === "svg" ? exportSvg(doc) : exportPdf(doc, req.title);
}
