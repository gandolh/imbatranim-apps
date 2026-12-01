import type { PdfBytes, Point, Rect } from "../api/types.js";

export type SignatureMark =
  | { kind: "image"; image: PdfBytes }
  | { kind: "vector"; paths: Point[][]; width?: number };

export interface PlaceSignatureOptions {
  page: number;
  rect: Rect;
  mark: SignatureMark;
}

export interface Sign {
  place(opts: PlaceSignatureOptions): void;

  fillSignatureField(name: string, mark: SignatureMark): void;
}
