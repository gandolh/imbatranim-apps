import type { PageSize, PdfBytes } from "../api/types.js";

export type PageInsert =
  | { kind: "blank"; size?: PageSize }
  | { kind: "bytes"; bytes: PdfBytes; pages?: number[] };

export interface Pages {
  rotate(page: number, degrees: 90 | 180 | 270 | -90 | -180 | -270): void;

  delete(pages: number | number[]): void;

  reorder(fromIndex: number, toIndex: number): void;

  insert(atIndex: number, what: PageInsert): Promise<void>;

  extract(pages: number[]): Promise<PdfBytes>;
}
