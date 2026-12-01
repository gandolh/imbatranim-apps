import type { PdfBytes } from "../api/types.js";

export type SplitSpec =
  { ranges: [start: number, end: number][] } | { every: number };

export interface Assemble {
  merge(...sources: PdfBytes[]): Promise<void>;

  split(spec: SplitSpec): Promise<PdfBytes[]>;
}
