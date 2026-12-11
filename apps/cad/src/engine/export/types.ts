import type { DocumentInit } from "../model/document";

export type ExportKind = "svg" | "pdf";

export type ExportRequest = { kind: ExportKind; title: string; drawing: DocumentInit };
