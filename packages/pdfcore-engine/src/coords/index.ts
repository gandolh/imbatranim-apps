import type { Box, Point, Rect } from "../api/types.js";

export interface PageSizePt {
  width: number;
  height: number;
}

export interface ViewTransform {
  page: PageSizePt;
  scale: number;
  rotation?: 0 | 90 | 180 | 270;
}

export function rectToBox(r: Rect): Box {
  const [x1, y1, x2, y2] = r;
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1),
  };
}

export function boxToRect(b: Box): Rect {
  return [b.x, b.y, b.x + b.w, b.y + b.h];
}

export function screenToPdfPoint(p: Point, t: ViewTransform): Point {
  const { width: w, height: h } = t.page;
  const sx = p.x / t.scale;
  const sy = p.y / t.scale;
  switch (t.rotation ?? 0) {
    case 90:
      return { x: sy, y: sx };
    case 180:
      return { x: w - sx, y: sy };
    case 270:
      return { x: w - sy, y: h - sx };
    default:
      return { x: sx, y: h - sy };
  }
}

export function pdfToScreenPoint(p: Point, t: ViewTransform): Point {
  const { width: w, height: h } = t.page;
  let x: number;
  let y: number;
  switch (t.rotation ?? 0) {
    case 90:
      x = p.y;
      y = p.x;
      break;
    case 180:
      x = w - p.x;
      y = p.y;
      break;
    case 270:
      x = h - p.y;
      y = w - p.x;
      break;
    default:
      x = p.x;
      y = h - p.y;
      break;
  }
  return { x: x * t.scale, y: y * t.scale };
}

export function screenBoxToPdf(b: Box, t: ViewTransform): Box {
  const p1 = screenToPdfPoint({ x: b.x, y: b.y }, t);
  const p2 = screenToPdfPoint({ x: b.x + b.w, y: b.y + b.h }, t);
  return {
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    w: Math.abs(p2.x - p1.x),
    h: Math.abs(p2.y - p1.y),
  };
}

export function pdfBoxToScreen(b: Box, t: ViewTransform): Box {
  const p1 = pdfToScreenPoint({ x: b.x, y: b.y }, t);
  const p2 = pdfToScreenPoint({ x: b.x + b.w, y: b.y + b.h }, t);
  return {
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    w: Math.abs(p2.x - p1.x),
    h: Math.abs(p2.y - p1.y),
  };
}

export function screenBoxToPdfRect(b: Box, t: ViewTransform): Rect {
  return boxToRect(screenBoxToPdf(b, t));
}

export function pdfRectToScreenBox(r: Rect, t: ViewTransform): Box {
  return pdfBoxToScreen(rectToBox(r), t);
}

export function snap(value: number, grid: number): number {
  if (grid <= 0) return value;
  return Math.round(value / grid) * grid;
}

export function normalizeBox(b: Box): Box {
  return {
    x: b.w < 0 ? b.x + b.w : b.x,
    y: b.h < 0 ? b.y + b.h : b.y,
    w: Math.abs(b.w),
    h: Math.abs(b.h),
  };
}

export function pointInRect(p: Point, r: Rect): boolean {
  const b = rectToBox(r);
  return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
}
