import type { PageViewport, Rect, TextItem } from "../api/types.js";
import {
  pdfBoxToScreen,
  pdfRectToScreenBox,
  type ViewTransform,
} from "../coords/index.js";

export interface DomElementLike {
  appendChild(node: DomElementLike): unknown;
  removeChild(node: DomElementLike): unknown;
  remove(): void;
  setAttribute(name: string, value: string): void;
  textContent: string | null;
  readonly style: DomStyleLike;
}

export interface DomStyleLike {
  setProperty(name: string, value: string): void;
}

export interface DomDocumentLike {
  createElement(tagName: string): DomElementLike;
}

export interface TextSpanLayout {
  str: string;
  left: number;
  top: number;
  width: number;
  height: number;
  fontSizePx: number;
}

export function toViewTransform(viewport: PageViewport): ViewTransform {
  return {
    page: { width: viewport.pageWidth, height: viewport.pageHeight },
    scale: viewport.scale,
    rotation: normalizeRotation(viewport.rotation),
  };
}

function normalizeRotation(deg: number): 0 | 90 | 180 | 270 {
  const r = ((deg % 360) + 360) % 360;
  return r === 90 || r === 180 || r === 270 ? r : 0;
}

export function layoutTextItems(
  items: TextItem[],
  viewport: PageViewport,
): TextSpanLayout[] {
  const t = toViewTransform(viewport);
  return items.map((item) => {
    const box = pdfBoxToScreen(
      { x: item.x, y: item.y, w: item.w, h: item.h },
      t,
    );
    return {
      str: item.str,
      left: box.x,
      top: box.y,
      width: box.w,
      height: box.h,
      fontSizePx: box.h,
    };
  });
}

export function layoutHighlightRects(
  rects: Rect[],
  viewport: PageViewport,
): Array<{ x: number; y: number; w: number; h: number }> {
  const t = toViewTransform(viewport);
  return rects.map((r) => pdfRectToScreenBox(r, t));
}

export interface TextLayerHandle {
  readonly root: DomElementLike;
  highlightRects(rects: Rect[], opts?: { className?: string }): void;
  clearHighlights(): void;
  destroy(): void;
}

export interface BuildTextLayerOptions {
  document: DomDocumentLike;
  container: DomElementLike;
  items: TextItem[];
  viewport: PageViewport;
  className?: string;
  highlightClassName?: string;
}

export function buildTextLayer(opts: BuildTextLayerOptions): TextLayerHandle {
  const { document: doc, container, items, viewport } = opts;
  const rootClass = opts.className ?? "pdfcore-text-layer";
  const highlightClass = opts.highlightClassName ?? "pdfcore-text-highlight";

  const root = doc.createElement("div");
  root.setAttribute("class", rootClass);
  setStyles(root, {
    position: "absolute",
    inset: "0",
    overflow: "hidden",
    "line-height": "1",
    "user-select": "text",
  });

  const spansLayer = doc.createElement("div");
  spansLayer.setAttribute("class", `${rootClass}__spans`);
  setStyles(spansLayer, { position: "absolute", inset: "0" });
  root.appendChild(spansLayer);

  const highlightLayer = doc.createElement("div");
  highlightLayer.setAttribute("class", `${rootClass}__highlights`);
  setStyles(highlightLayer, {
    position: "absolute",
    inset: "0",
    "pointer-events": "none",
  });
  root.appendChild(highlightLayer);

  for (const span of layoutTextItems(items, viewport)) {
    const el = doc.createElement("span");
    el.textContent = span.str;
    setStyles(el, {
      position: "absolute",
      left: `${span.left}px`,
      top: `${span.top}px`,
      width: `${span.width}px`,
      height: `${span.height}px`,
      "font-size": `${span.fontSizePx}px`,
      "line-height": `${span.height}px`,
      "white-space": "pre",
      "transform-origin": "0 0",
      color: "transparent",
    });
    spansLayer.appendChild(el);
  }

  container.appendChild(root);

  let highlightNodes: DomElementLike[] = [];

  function highlightRects(rects: Rect[], hOpts?: { className?: string }): void {
    clearHighlights();
    const cls = hOpts?.className ?? highlightClass;
    for (const box of layoutHighlightRects(rects, viewport)) {
      const mark = doc.createElement("div");
      mark.setAttribute("class", cls);
      setStyles(mark, {
        position: "absolute",
        left: `${box.x}px`,
        top: `${box.y}px`,
        width: `${box.w}px`,
        height: `${box.h}px`,
      });
      highlightLayer.appendChild(mark);
      highlightNodes.push(mark);
    }
  }

  function clearHighlights(): void {
    for (const node of highlightNodes) highlightLayer.removeChild(node);
    highlightNodes = [];
  }

  function destroy(): void {
    clearHighlights();
    container.removeChild(root);
  }

  return { root, highlightRects, clearHighlights, destroy };
}

function setStyles(el: DomElementLike, styles: Record<string, string>): void {
  for (const [prop, value] of Object.entries(styles)) {
    el.style.setProperty(prop, value);
  }
}
