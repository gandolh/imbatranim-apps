export type PdfBytes = Uint8Array;

export interface Point {
  x: number;
  y: number;
}

export type Rect = [x1: number, y1: number, x2: number, y2: number];

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PageSize {
  width: number;
  height: number;
}

export interface Color {
  r: number;
  g: number;
  b: number;
}

export type StandardFont =
  | "Helvetica"
  | "Helvetica-Bold"
  | "Helvetica-Oblique"
  | "Times-Roman"
  | "Times-Bold"
  | "Times-Italic"
  | "Courier"
  | "Courier-Bold";

export interface RenderTarget {
  getContext(contextId: "2d"): unknown;
  width: number;
  height: number;
}

export interface RenderOptions {
  scale?: number;
  rotation?: 0 | 90 | 180 | 270;
}

export interface RenderResult {
  width: number;
  height: number;
}

export interface PageViewport {
  width: number;
  height: number;
  pageWidth: number;
  pageHeight: number;
  scale: number;
  rotation: number;
}

export interface TextItem {
  page: number;
  x: number;
  y: number;
  str: string;
  w: number;
  h: number;
}

export interface TextExtractOptions {
  pages?: number[];
}

export interface TextSearchOptions {
  caseSensitive?: boolean;
  wholeWord?: boolean;
  ignoreDiacritics?: boolean;
  pages?: number[];
}

export interface TextHit {
  page: number;
  rects: Rect[];
  context: string;
}

export interface OutlineNode {
  title: string;
  pageIndex?: number;
  dest?: string;
  children: OutlineNode[];
}

export interface NamedDestination {
  name: string;
  pageIndex?: number;
}

export interface DocumentMetadata {
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;
}

export interface CreateDocOptions {
  pageSize?: PageSize;
  pages?: number;
}

export interface DrawTextOptions {
  page?: number;
  at: Point;
  size?: number;
  font?: StandardFont;
  color?: Color;
}
