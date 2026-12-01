import type { Color, PdfBytes, Point, Rect } from "../api/types.js";

export type AnnotationType =
  | "highlight"
  | "underline"
  | "strikeout"
  | "ink"
  | "rect"
  | "line"
  | "arrow"
  | "freeText"
  | "note"
  | "stamp";

export interface AnnotationBase {
  page: number;
  color?: Color;
  opacity?: number;
  contents?: string;
  author?: string;
}

export interface MarkupAnnotationSpec extends AnnotationBase {
  type: "highlight" | "underline" | "strikeout";
  rect: Rect;
  rects?: Rect[];
}

export interface InkAnnotationSpec extends AnnotationBase {
  type: "ink";
  paths: Point[][];
  width?: number;
}

export interface RectAnnotationSpec extends AnnotationBase {
  type: "rect";
  rect: Rect;
  width?: number;
  fill?: Color;
}

export interface LineAnnotationSpec extends AnnotationBase {
  type: "line" | "arrow";
  start: Point;
  end: Point;
  width?: number;
}

export interface FreeTextAnnotationSpec extends AnnotationBase {
  type: "freeText";
  rect: Rect;
  text: string;
  fontSize?: number;
}

export interface NoteAnnotationSpec extends AnnotationBase {
  type: "note";
  at: Point;
  text: string;
}

export interface StampAnnotationSpec extends AnnotationBase {
  type: "stamp";
  rect: Rect;
  image?: PdfBytes;
  name?: string;
}

export type AnnotationSpec =
  | MarkupAnnotationSpec
  | InkAnnotationSpec
  | RectAnnotationSpec
  | LineAnnotationSpec
  | FreeTextAnnotationSpec
  | NoteAnnotationSpec
  | StampAnnotationSpec;

export type Annotation = AnnotationSpec & {
  id: string;
};

export type AnnotationPatch = AnnotationSpec extends infer S
  ? S extends AnnotationSpec
    ? Partial<Omit<S, "type">>
    : never
  : never;

export interface Annotate {
  add(spec: AnnotationSpec): string;

  update(id: string, patch: AnnotationPatch): void;

  delete(id: string): void;

  list(page?: number): Annotation[];
}
