import { useEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import {
  layoutTextBox,
  pdfRectToScreenBox,
  pdfToScreenPoint,
  prepareTextBox,
  screenBoxToPdfRect,
  screenToPdfPoint,
  TEXT_BOX_LEADING,
  TEXT_BOX_PADDING,
  toViewTransform,
} from "@pdfcore/engine/browser";
import type { Annotation, PageViewport, Point } from "@pdfcore/engine";
import { useSystem } from "@imbatranim/ui";
import { useReader } from "../app/context";
import { useEditor } from "./context";
import { cssColor } from "./util";

interface Pt {
  x: number;
  y: number;
}

type Draft =
  { kind: "box"; start: Pt; cur: Pt } | { kind: "seg"; start: Pt; cur: Pt } | { kind: "ink"; points: Pt[] } | null;

interface TextEntry {
  kind: "freeText" | "note";
  at: Pt;
  box?: { w: number; h: number };
}

const MIN_DRAG = 4;

export interface PageAnnotateLayerProps {
  page: number;
  vp: PageViewport;
}

export function PageAnnotateLayer({ page, vp }: PageAnnotateLayerProps): JSX.Element | null {
  const system = useSystem();
  const { doc } = useReader();
  const editor = useEditor();
  const {
    tool,
    color,
    opacity,
    strokeWidth,
    addAnnotation,
    addedIds,
    selectedId,
    setSelectedId,
    deleteAnnotation,
    signMark,
    setSignMark,
    setTool,
    syncRaster,
  } = editor;

  const t = useMemo(() => toViewTransform(vp), [vp]);
  const svgRef = useRef<SVGSVGElement>(null);
  const [draft, setDraft] = useState<Draft>(null);
  const [entry, setEntry] = useState<TextEntry | null>(null);
  const [entryText, setEntryText] = useState("");
  const [adding, setAdding] = useState(false);

  const drawing = tool !== "select";
  const w = vp.width;
  const h = vp.height;

  const marks: Annotation[] = doc ? doc.annotate.list(page).filter((a) => addedIds.has(a.id) || a.type === "note") : [];

  const local = (e: { clientX: number; clientY: number }): Pt => {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- the handlers run only while the layer is mounted
    const r = svgRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!drawing || !doc) return;
    if (entry) return;
    e.preventDefault();
    capturePointer(e.target, e.pointerId, true);
    const p = local(e);
    switch (tool) {
      case "ink":
        setDraft({ kind: "ink", points: [p] });
        break;
      case "line":
      case "arrow":
        setDraft({ kind: "seg", start: p, cur: p });
        break;
      default:
        setDraft({ kind: "box", start: p, cur: p });
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!draft) return;
    const p = local(e);
    setDraft((d) => {
      if (!d) return d;
      if (d.kind === "ink") return { kind: "ink", points: [...d.points, p] };
      return { ...d, cur: p };
    });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!draft || !doc) return;
    capturePointer(e.target, e.pointerId, false);
    const d = draft;
    setDraft(null);

    if (d.kind === "ink") {
      if (d.points.length < 2) return;
      const path = d.points.map((p) => screenToPdfPoint(p, t));
      addAnnotation({
        type: "ink",
        page,
        paths: [path],
        width: strokeWidth,
        color,
        opacity,
      });
      return;
    }

    if (d.kind === "seg") {
      const start = screenToPdfPoint(d.start, t);
      const end = screenToPdfPoint(d.cur, t);
      addAnnotation({
        type: tool === "arrow" ? "arrow" : "line",
        page,
        start,
        end,
        width: strokeWidth,
        color,
        opacity,
      });
      return;
    }

    const box = normBox(d.start, d.cur);
    const isClick = box.w < MIN_DRAG && box.h < MIN_DRAG;

    if (tool === "note") {
      setEntryText("");
      setEntry({ kind: "note", at: d.cur });
      return;
    }
    if (tool === "freeText") {
      const b = isClick ? { ...box, w: 180, h: 44 } : box;
      setEntryText("");
      setEntry({ kind: "freeText", at: { x: b.x, y: b.y }, box: { w: b.w, h: b.h } });
      return;
    }
    if (isClick) return;

    const rect = screenBoxToPdfRect(box, t);
    if (tool === "sign") {
      if (!signMark) return;
      doc.sign.place({ page, rect, mark: signMark });
      setSignMark(null);
      setTool("select");
      void syncRaster();
      return;
    }
    if (tool === "rect") {
      addAnnotation({ type: "rect", page, rect, width: strokeWidth, color, opacity });
      return;
    }
    addAnnotation({
      type: tool as "highlight" | "underline" | "strikeout",
      page,
      rect,
      color,
      opacity,
    });
  };

  const commitEntry = async () => {
    if (adding) return;
    if (!entry || !doc) {
      setEntry(null);
      return;
    }
    const text = entryText.trim();
    if (!text) {
      setEntry(null);
      return;
    }
    if (entry.kind === "note") {
      const at = screenToPdfPoint(entry.at, t);
      addAnnotation({ type: "note", page, at, text, color });
    } else {
      setAdding(true);
      try {
        await prepareTextBox(text);
      } catch (err) {
        system.notify({
          level: "error",
          title: "Text not added",
          body: err instanceof Error ? err.message : String(err),
        });
        return;
      } finally {
        setAdding(false);
      }
      // Cancelled, or the page scrolled away, while the font was loading.
      if (!entryRef.current) return;
      const b = entry.box ?? { w: 180, h: 44 };
      const rect = screenBoxToPdfRect({ x: entry.at.x, y: entry.at.y, w: b.w, h: b.h }, t);
      addAnnotation({ type: "freeText", page, rect, text, fontSize: 12, color });
    }
    setEntry(null);
    setEntryText("");
  };

  const entryRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (entry) entryRef.current?.focus();
  }, [entry]);

  const active = drawing || marks.length > 0 || !!entry;
  if (!active && !selectedId) {
    return null;
  }

  return (
    <div
      className="absolute inset-0 z-[4] [--norpdf-accent-strong:color-mix(in_srgb,var(--accent)_72%,#000)]"
      style={{ width: w, height: h, cursor: drawing ? "crosshair" : undefined }}
    >
      <svg
        ref={svgRef}
        className="absolute inset-0 overflow-visible"
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        style={{ pointerEvents: drawing && !entry ? "auto" : "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        {marks.map((a) => (
          <AnnotationMark
            key={a.id}
            ann={a}
            t={t}
            selected={a.id === selectedId}
            selectable={tool === "select"}
            onSelect={() => setSelectedId(a.id)}
          />
        ))}
        {draft && <DraftPreview draft={draft} tool={tool} color={color} strokeWidth={strokeWidth} />}
      </svg>

      {selectedId &&
        (() => {
          const sel = marks.find((m) => m.id === selectedId);
          if (!sel) return null;
          const anchor = markAnchor(sel, t);
          return (
            <button
              type="button"
              className="bg-error text-on-error text-subhead absolute z-[6] grid h-5 w-5 -translate-x-[40%] -translate-y-[60%] place-items-center border-none leading-none shadow-md hover:brightness-110"
              style={{ left: anchor.x, top: anchor.y }}
              title="Delete annotation"
              onClick={() => void deleteAnnotation(selectedId)}
            >
              ×
            </button>
          );
        })()}

      {entry && (
        <div
          className="border-outline-variant bg-surface-container-lowest absolute z-[7] flex min-w-[160px] flex-col gap-1 border p-2 shadow-(--k-shadow-menu)"
          style={{
            left: entry.at.x,
            top: entry.at.y,
            width: entry.box?.w ?? 190,
            pointerEvents: "auto",
          }}
        >
          <textarea
            ref={entryRef}
            className="border-outline-variant bg-surface-container-lowest text-on-surface font-ui focus:border-primary text-control min-h-[46px] resize-y border px-1.5 py-1 outline-none"
            value={entryText}
            readOnly={adding}
            placeholder={entry.kind === "note" ? "Note…" : "Text…"}
            onChange={(ev) => setEntryText(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey)) {
                ev.preventDefault();
                void commitEntry();
              }
              if (ev.key === "Escape") {
                ev.preventDefault();
                setEntry(null);
              }
            }}
          />
          <div className="flex justify-end gap-1">
            <button
              type="button"
              className="text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface font-ui text-label px-2 py-0.5"
              onClick={() => setEntry(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="bg-primary text-on-primary font-ui text-label px-2 py-0.5 font-semibold hover:brightness-110"
              disabled={adding}
              onClick={() => void commitEntry()}
            >
              Add
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AnnotationMark({
  ann,
  t,
  selected,
  selectable,
  onSelect,
}: {
  ann: Annotation;
  t: ReturnType<typeof toViewTransform>;
  selected: boolean;
  selectable: boolean;
  onSelect: () => void;
}): JSX.Element | null {
  const stroke = ann.color ? cssColor(ann.color) : "var(--accent)";
  const alpha = ann.opacity ?? 1;
  const pe = selectable ? "auto" : "none";
  const selStyle = selected
    ? { outline: "none", filter: "drop-shadow(0 0 0 1px var(--norpdf-accent-strong))" }
    : undefined;

  const wrap = (inner: JSX.Element): JSX.Element => (
    <g
      style={{ cursor: selectable ? "pointer" : "default", pointerEvents: pe, ...selStyle }}
      onPointerDown={(e) => {
        if (selectable) {
          e.stopPropagation();
          onSelect();
        }
      }}
    >
      {selected && <SelectionHalo ann={ann} t={t} />}
      {inner}
    </g>
  );

  switch (ann.type) {
    case "highlight": {
      const rects = [ann.rect, ...(ann.rects ?? [])];
      return wrap(
        <g style={{ mixBlendMode: "multiply" }}>
          {rects.map((r, i) => {
            const b = pdfRectToScreenBox(r, t);
            return (
              <rect
                key={i}
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                fill={cssColor(ann.color ?? { r: 0.95, g: 0.72, b: 0.2 }, Math.min(alpha, 0.45))}
                rx={1}
              />
            );
          })}
        </g>,
      );
    }
    case "underline":
    case "strikeout": {
      const rects = [ann.rect, ...(ann.rects ?? [])];
      return wrap(
        <g>
          {rects.map((r, i) => {
            const b = pdfRectToScreenBox(r, t);
            const y = ann.type === "underline" ? b.y + b.h - 1.5 : b.y + b.h / 2;
            return (
              <line
                key={i}
                x1={b.x}
                y1={y}
                x2={b.x + b.w}
                y2={y}
                stroke={stroke}
                strokeWidth={1.8}
                strokeOpacity={alpha}
              />
            );
          })}
        </g>,
      );
    }
    case "rect": {
      const b = pdfRectToScreenBox(ann.rect, t);
      return wrap(
        <rect
          x={b.x}
          y={b.y}
          width={b.w}
          height={b.h}
          fill={ann.fill ? cssColor(ann.fill, alpha) : "none"}
          stroke={stroke}
          strokeWidth={(ann.width ?? 1) * t.scale}
          strokeOpacity={alpha}
        />,
      );
    }
    case "line":
    case "arrow": {
      const s = pdfToScreenPoint(ann.start, t);
      const e = pdfToScreenPoint(ann.end, t);
      return wrap(
        <g stroke={stroke} strokeWidth={(ann.width ?? 1) * t.scale} strokeOpacity={alpha}>
          <line x1={s.x} y1={s.y} x2={e.x} y2={e.y} />
          {ann.type === "arrow" && arrowHead(s, e, stroke)}
        </g>,
      );
    }
    case "ink": {
      return wrap(
        <g
          fill="none"
          stroke={stroke}
          strokeWidth={(ann.width ?? 1) * t.scale}
          strokeOpacity={alpha}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {ann.paths.map((path, i) => (
            <polyline key={i} points={path.map((p) => pointStr(pdfToScreenPoint(p, t))).join(" ")} />
          ))}
        </g>,
      );
    }
    case "freeText": {
      // Drawn as the save draws it: the same lines, from the corner where the page's own text starts.
      const [left, bottom, right, top] = ann.rect;
      const size = ann.fontSize ?? 12;
      const corner = pdfToScreenPoint({ x: left, y: top }, t);
      return wrap(
        <foreignObject
          className="overflow-visible"
          width={(right - left) * t.scale}
          height={(top - bottom) * t.scale}
          transform={`translate(${corner.x} ${corner.y}) rotate(${t.rotation ?? 0})`}
        >
          <div
            className="box-border h-full w-full rounded-[2px] whitespace-pre outline-1 outline-dashed"
            style={{
              color: stroke,
              fontFamily: "Helvetica, Arial, 'Liberation Sans', sans-serif",
              fontSize: size * t.scale,
              lineHeight: TEXT_BOX_LEADING,
              paddingInline: TEXT_BOX_PADDING * t.scale,
            }}
          >
            {layoutTextBox(ann.text, right - left, size).lines.join("\n")}
          </div>
        </foreignObject>,
      );
    }
    case "note": {
      const p = pdfToScreenPoint(ann.at, t);
      return wrap(
        <g transform={`translate(${p.x - 8} ${p.y - 8})`}>
          <title>{ann.text}</title>
          <rect x={0} y={0} width={18} height={18} rx={2} fill={stroke} fillOpacity={0.9} />
          <path d="M4 5.5h10M4 9h10M4 12.5h6" stroke="#fff" strokeWidth={1.2} fill="none" />
        </g>,
      );
    }
    default:
      return null;
  }
}

function SelectionHalo({ ann, t }: { ann: Annotation; t: ReturnType<typeof toViewTransform> }): JSX.Element | null {
  const b = boundsOf(ann, t);
  if (!b) return null;
  return (
    <rect
      x={b.x - 4}
      y={b.y - 4}
      width={b.w + 8}
      height={b.h + 8}
      fill="none"
      stroke="var(--norpdf-accent-strong)"
      strokeWidth={1.5}
      strokeDasharray="4 3"
      rx={3}
    />
  );
}

function DraftPreview({
  draft,
  tool,
  color,
  strokeWidth,
}: {
  draft: NonNullable<Draft>;
  tool: string;
  color: { r: number; g: number; b: number };
  strokeWidth: number;
}): JSX.Element {
  const stroke = cssColor(color);
  if (draft.kind === "ink") {
    return (
      <polyline
        points={draft.points.map(pointStr).join(" ")}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }
  if (draft.kind === "seg") {
    return (
      <g stroke={stroke} strokeWidth={strokeWidth}>
        <line x1={draft.start.x} y1={draft.start.y} x2={draft.cur.x} y2={draft.cur.y} />
        {tool === "arrow" && arrowHead(draft.start, draft.cur, stroke)}
      </g>
    );
  }
  const b = normBox(draft.start, draft.cur);
  if (tool === "highlight") {
    return (
      <rect
        x={b.x}
        y={b.y}
        width={b.w}
        height={b.h}
        fill={cssColor(color, 0.4)}
        style={{ mixBlendMode: "multiply" }}
        rx={1}
      />
    );
  }
  if (tool === "underline" || tool === "strikeout") {
    const y = tool === "underline" ? b.y + b.h : b.y + b.h / 2;
    return <line x1={b.x} y1={y} x2={b.x + b.w} y2={y} stroke={stroke} strokeWidth={1.8} />;
  }
  return (
    <rect
      x={b.x}
      y={b.y}
      width={b.w}
      height={b.h}
      fill="none"
      stroke={stroke}
      strokeWidth={1.5}
      strokeDasharray={tool === "sign" || tool === "freeText" ? "5 3" : undefined}
      rx={2}
    />
  );
}

function capturePointer(target: EventTarget | null, id: number, on: boolean): void {
  const el = target as Element | null;
  try {
    if (on) el?.setPointerCapture?.(id);
    else el?.releasePointerCapture?.(id);
  } catch {
    /* no active pointer (e.g. synthetic events) — ignore */
  }
}

function normBox(a: Pt, b: Pt): { x: number; y: number; w: number; h: number } {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

function pointStr(p: Pt): string {
  return `${p.x},${p.y}`;
}

function arrowHead(from: Pt, to: Pt, stroke: string): JSX.Element {
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  const len = 11;
  const spread = 0.45;
  const p1 = { x: to.x - len * Math.cos(ang - spread), y: to.y - len * Math.sin(ang - spread) };
  const p2 = { x: to.x - len * Math.cos(ang + spread), y: to.y - len * Math.sin(ang + spread) };
  return <polyline points={`${p1.x},${p1.y} ${to.x},${to.y} ${p2.x},${p2.y}`} fill="none" stroke={stroke} />;
}

function boundsOf(
  ann: Annotation,
  t: ReturnType<typeof toViewTransform>,
): { x: number; y: number; w: number; h: number } | null {
  const pts: Pt[] = [];
  const push = (p: Point) => pts.push(pdfToScreenPoint(p, t));
  switch (ann.type) {
    case "highlight":
    case "underline":
    case "strikeout":
    case "rect":
    case "freeText": {
      const b = pdfRectToScreenBox(ann.rect, t);
      return b;
    }
    case "line":
    case "arrow":
      push(ann.start);
      push(ann.end);
      break;
    case "ink":
      for (const path of ann.paths) for (const p of path) push(p);
      break;
    case "note": {
      const p = pdfToScreenPoint(ann.at, t);
      return { x: p.x - 9, y: p.y - 9, w: 18, h: 18 };
    }
    default:
      return null;
  }
  if (!pts.length) return null;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

function markAnchor(ann: Annotation, t: ReturnType<typeof toViewTransform>): Pt {
  const b = boundsOf(ann, t);
  if (!b) return { x: 0, y: 0 };
  return { x: b.x + b.w, y: b.y };
}
