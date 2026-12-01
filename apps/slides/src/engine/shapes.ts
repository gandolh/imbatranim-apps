import { NS } from "./ns.ts";
import { createElement, type XmlElement } from "./xml.ts";

export type ShapeKind = "sp" | "pic" | "grpSp" | "cxnSp" | "graphicFrame" | "contentPart";

const SHAPE_KINDS = new Set<string>(["sp", "pic", "grpSp", "cxnSp", "graphicFrame", "contentPart"]);

const NV: Record<ShapeKind, string> = {
  sp: "nvSpPr",
  pic: "nvPicPr",
  grpSp: "nvGrpSpPr",
  cxnSp: "nvCxnSpPr",
  graphicFrame: "nvGraphicFramePr",
  contentPart: "nvContentPartPr",
};

export function shapeKind(el: XmlElement): ShapeKind | null {
  if ((el.ns === NS.p || el.ns === NS.dsp) && SHAPE_KINDS.has(el.local)) return el.local as ShapeKind;
  return null;
}

export function alternateBranch(el: XmlElement): XmlElement | null {
  if (!el.is(NS.mc, "AlternateContent")) return null;
  const fallback = el.child(NS.mc, "Fallback");
  const branch = fallback ?? el.child(NS.mc, "Choice");
  return branch?.elements().find((c) => shapeKind(c) !== null) ?? null;
}

export function childShapes(tree: XmlElement): XmlElement[] {
  return tree.elements().filter((c) => shapeKind(c) !== null || c.is(NS.mc, "AlternateContent"));
}

export function drawable(el: XmlElement): XmlElement | null {
  return shapeKind(el) ? el : alternateBranch(el);
}

export function spTree(root: XmlElement): XmlElement | null {
  return root.path([NS.p, "cSld"], [NS.p, "spTree"]);
}

export function nonVisual(el: XmlElement): XmlElement | null {
  const kind = shapeKind(el);
  return kind ? el.child(el.ns as string, NV[kind]) : null;
}

export function cNvPr(el: XmlElement): XmlElement | null {
  const nv = nonVisual(el);
  return nv ? nv.child(el.ns as string, "cNvPr") : null;
}

export function shapeId(el: XmlElement): string | null {
  const d = drawable(el);
  return d ? (cNvPr(d)?.attr("id") ?? null) : null;
}

export function shapeName(el: XmlElement): string {
  const d = drawable(el);
  return d ? (cNvPr(d)?.attr("name") ?? "") : "";
}

export function findShape(tree: XmlElement, id: string): XmlElement | null {
  for (const el of childShapes(tree)) {
    if (shapeId(el) === id) return el;
    const d = drawable(el);
    if (d && shapeKind(d) === "grpSp") {
      const inner = findShape(d, id);
      if (inner) return inner;
    }
  }
  return null;
}

export function usedIds(tree: XmlElement, out = new Set<number>()): Set<number> {
  const own = tree.path([NS.p, "nvGrpSpPr"], [NS.p, "cNvPr"])?.attr("id");
  if (own) out.add(Number(own));
  for (const el of childShapes(tree)) {
    const id = Number(shapeId(el));
    if (Number.isFinite(id)) out.add(id);
    const d = drawable(el);
    if (d && shapeKind(d) === "grpSp") usedIds(d, out);
  }
  return out;
}

export function nextShapeId(tree: XmlElement): number {
  let max = 1;
  for (const id of usedIds(tree)) if (id > max) max = id;
  return max + 1;
}

export type Placeholder = {
  type: string;
  idx: string | null;
};

export function placeholderOf(el: XmlElement): Placeholder | null {
  const d = drawable(el);
  if (!d) return null;
  const nv = nonVisual(d);
  const ph = nv?.child(d.ns as string, "nvPr")?.child(NS.p, "ph");
  if (!ph) return null;
  return { type: ph.attr("type") ?? "obj", idx: ph.attr("idx") };
}

export function masterPlaceholderType(type: string): string {
  if (type === "ctrTitle") return "title";
  if (type === "title" || type === "dt" || type === "ftr" || type === "sldNum") return type;
  return "body";
}

function sameTitleFamily(a: string, b: string): boolean {
  const t = (x: string) => (x === "ctrTitle" ? "title" : x);
  return t(a) === t(b);
}

export function matchLayoutPlaceholder(layoutTree: XmlElement, ph: Placeholder): XmlElement | null {
  const shapes = childShapes(layoutTree);
  if (ph.idx !== null) {
    const byIdx = shapes.find((s) => placeholderOf(s)?.idx === ph.idx);
    if (byIdx) return byIdx;
  }
  return (
    shapes.find((s) => {
      const other = placeholderOf(s);
      return other !== null && sameTitleFamily(other.type, ph.type);
    }) ?? null
  );
}

export function matchMasterPlaceholder(masterTree: XmlElement, type: string): XmlElement | null {
  const want = masterPlaceholderType(type);
  return (
    childShapes(masterTree).find((s) => {
      const other = placeholderOf(s);
      return other !== null && masterPlaceholderType(other.type) === want;
    }) ?? null
  );
}

export type Xfrm = {
  x: number;
  y: number;
  cx: number;
  cy: number;
  rot: number;
  flipH: boolean;
  flipV: boolean;
};

export type ChildSpace = { chX: number; chY: number; chCx: number; chCy: number };

export function xfrmElement(el: XmlElement): XmlElement | null {
  const d = drawable(el);
  if (!d) return null;
  const kind = shapeKind(d);
  if (kind === "graphicFrame") return d.child(d.ns as string, "xfrm");
  const props = d.child(d.ns as string, kind === "grpSp" ? "grpSpPr" : "spPr");
  return props?.child(NS.a, "xfrm") ?? null;
}

const num = (v: string | null, fallback = 0) => {
  const n = v === null ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export function readXfrm(xfrm: XmlElement): Xfrm & Partial<ChildSpace> {
  const off = xfrm.child(NS.a, "off");
  const ext = xfrm.child(NS.a, "ext");
  const chOff = xfrm.child(NS.a, "chOff");
  const chExt = xfrm.child(NS.a, "chExt");
  const out: Xfrm & Partial<ChildSpace> = {
    x: num(off?.attr("x") ?? null),
    y: num(off?.attr("y") ?? null),
    cx: num(ext?.attr("cx") ?? null),
    cy: num(ext?.attr("cy") ?? null),
    rot: num(xfrm.attr("rot")) / 60000,
    flipH: xfrm.attr("flipH") === "1" || xfrm.attr("flipH") === "true",
    flipV: xfrm.attr("flipV") === "1" || xfrm.attr("flipV") === "true",
  };
  if (chOff && chExt) {
    out.chX = num(chOff.attr("x"));
    out.chY = num(chOff.attr("y"));
    out.chCx = num(chExt.attr("cx"));
    out.chCy = num(chExt.attr("cy"));
  }
  return out;
}

export function ownXfrm(el: XmlElement): (Xfrm & Partial<ChildSpace>) | null {
  const x = xfrmElement(el);
  if (!x || !x.child(NS.a, "off") || !x.child(NS.a, "ext")) return null;
  return readXfrm(x);
}

export function writeXfrm(el: XmlElement, next: Xfrm): void {
  const d = drawable(el);
  if (!d) throw new Error("not a shape");
  const kind = shapeKind(d) as ShapeKind;
  let xfrm = xfrmElement(d);
  if (!xfrm) {
    if (kind === "graphicFrame") {
      xfrm = createElement(d, d.ns as string, "xfrm", "p");
      const nv = nonVisual(d);
      if (nv) d.insertAfter(xfrm, nv);
      else d.insert(xfrm, 0);
    } else {
      const propsName = kind === "grpSp" ? "grpSpPr" : "spPr";
      let props = d.child(d.ns as string, propsName);
      if (!props) {
        props = createElement(d, d.ns as string, propsName, "p");
        const nv = nonVisual(d);
        if (nv) d.insertAfter(props, nv);
        else d.insert(props, 0);
      }
      xfrm = createElement(props, NS.a, "xfrm", "a");
      props.insert(xfrm, 0);
    }
  }
  const round = (n: number) => String(Math.round(n));
  const rot = Math.round((((next.rot % 360) + 360) % 360) * 60000);
  if (rot === 0) xfrm.removeAttr("rot");
  else xfrm.setAttr("rot", String(rot));
  if (next.flipH) xfrm.setAttr("flipH", "1");
  else xfrm.removeAttr("flipH");
  if (next.flipV) xfrm.setAttr("flipV", "1");
  else xfrm.removeAttr("flipV");
  let off = xfrm.child(NS.a, "off");
  if (!off) {
    off = createElement(xfrm, NS.a, "off", "a");
    xfrm.insert(off, 0);
  }
  off.setAttr("x", round(next.x));
  off.setAttr("y", round(next.y));
  let ext = xfrm.child(NS.a, "ext");
  if (!ext) {
    ext = createElement(xfrm, NS.a, "ext", "a");
    xfrm.insertAfter(ext, off);
  }
  ext.setAttr("cx", round(Math.max(0, next.cx)));
  ext.setAttr("cy", round(Math.max(0, next.cy)));
}

export function writeGroupXfrm(el: XmlElement, next: Xfrm): void {
  const d = drawable(el);
  if (!d) return;
  const x = xfrmElement(d);
  if (x && (!x.child(NS.a, "chOff") || !x.child(NS.a, "chExt"))) {
    const old = readXfrm(x);
    const chOff = createElement(x, NS.a, "chOff", "a", { x: String(old.x), y: String(old.y) });
    const chExt = createElement(x, NS.a, "chExt", "a", { cx: String(old.cx), cy: String(old.cy) });
    x.append(chOff);
    x.append(chExt);
  }
  writeXfrm(d, next);
}
