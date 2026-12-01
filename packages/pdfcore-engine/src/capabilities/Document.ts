import type { DocumentMetadata, PageSize, PdfBytes } from "../api/types.js";

export interface Document {
  pageCount(): number;

  pageSize(page: number): PageSize;

  pageSizes(): PageSize[];

  metadata(): DocumentMetadata;

  save(): Promise<PdfBytes>;
}
