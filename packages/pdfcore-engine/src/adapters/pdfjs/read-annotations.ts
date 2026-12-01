import type { Color, PdfBytes, Point, Rect } from "../../api/types.js";
import type { AnnotationSpec } from "../../capabilities/Annotate.js";
import { withPdfjsDoc } from "./document.js";

export interface RawAnnotation {
  subtype: string;
  page: number;
  rect: Rect;
  color?: Color;
  fill?: Color;
  opacity?: number;
  contents?: string;
  author?: string;
  width?: number;
  quadPoints?: number[];
  inkList?: number[][];
  line?: [number, number, number, number];
  arrow?: boolean;
  name?: string;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

function quadBounds(q: number[]): Rect {
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- a quad has eight numbers
  const xs = [q[0]!, q[2]!, q[4]!, q[6]!];
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- a quad has eight numbers
  const ys = [q[1]!, q[3]!, q[5]!, q[7]!];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function toPoints(flat: number[]): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- the loop steps over pairs inside the array
    pts.push({ x: flat[i]!, y: flat[i + 1]! });
  }
  return pts;
}

export function rawToSpec(raw: RawAnnotation): AnnotationSpec | undefined {
  const base = {
    page: raw.page,
    ...(raw.color ? { color: raw.color } : {}),
    ...(raw.opacity !== undefined ? { opacity: raw.opacity } : {}),
    ...(raw.contents ? { contents: raw.contents } : {}),
    ...(raw.author ? { author: raw.author } : {}),
  };

  switch (raw.subtype) {
    case "Highlight":
    case "Underline":
    case "StrikeOut": {
      const type =
        raw.subtype === "Highlight"
          ? "highlight"
          : raw.subtype === "Underline"
            ? "underline"
            : "strikeout";
      let rects: Rect[] | undefined;
      if (raw.quadPoints && raw.quadPoints.length >= 8) {
        rects = [];
        for (let i = 0; i + 8 <= raw.quadPoints.length; i += 8) {
          rects.push(quadBounds(raw.quadPoints.slice(i, i + 8)));
        }
      }
      const rect = rects?.[0] ?? raw.rect;
      return {
        ...base,
        type,
        rect,
        ...(rects && rects.length > 1 ? { rects } : {}),
      };
    }
    case "Ink":
      return {
        ...base,
        type: "ink",
        paths: (raw.inkList ?? []).map(toPoints),
        ...(raw.width !== undefined ? { width: raw.width } : {}),
      };
    case "Square":
      return {
        ...base,
        type: "rect",
        rect: raw.rect,
        ...(raw.width !== undefined ? { width: raw.width } : {}),
        ...(raw.fill ? { fill: raw.fill } : {}),
      };
    case "Line": {
      const l = raw.line ?? [
        raw.rect[0],
        raw.rect[1],
        raw.rect[2],
        raw.rect[3],
      ];
      return {
        ...base,
        type: raw.arrow ? "arrow" : "line",
        start: { x: l[0], y: l[1] },
        end: { x: l[2], y: l[3] },
        ...(raw.width !== undefined ? { width: raw.width } : {}),
      };
    }
    case "FreeText":
      return {
        ...base,
        type: "freeText",
        rect: raw.rect,
        text: raw.contents ?? "",
      };
    case "Text":
      return {
        ...base,
        type: "note",
        at: { x: raw.rect[0], y: raw.rect[1] },
        text: raw.contents ?? "",
      };
    case "Stamp":
      return {
        ...base,
        type: "stamp",
        rect: raw.rect,
        ...(raw.name ? { name: raw.name } : {}),
      };
    default:
      return undefined;
  }
}

function colorFrom(
  c: Uint8ClampedArray | number[] | null | undefined,
): Color | undefined {
  if (!c || c.length < 3) return undefined;
  return {
    /* eslint-disable @typescript-eslint/no-non-null-assertion -- the colour has three components here */
    r: clamp01(c[0]! / 255),
    g: clamp01(c[1]! / 255),
    b: clamp01(c[2]! / 255),
    // eslint-enable @typescript-eslint/no-non-null-assertion
  };
}

export async function readAnnotationsWithPdfjs(
  bytes: PdfBytes,
): Promise<AnnotationSpec[]> {
  return withPdfjsDoc(bytes, async (pdf) => {
    const out: AnnotationSpec[] = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);

      const anns = await page.getAnnotations();
      for (const a of anns) {
        const endings: string[] = Array.isArray(a.lineEndings)
          ? a.lineEndings
          : [];
        const raw: RawAnnotation = {
          subtype: a.subtype,
          page: p,
          rect: [a.rect[0], a.rect[1], a.rect[2], a.rect[3]],
          color: colorFrom(a.color),
          fill: colorFrom(a.interiorColor),
          contents: a.contentsObj?.str || undefined,
          author: a.titleObj?.str || undefined,
          width:
            typeof a.borderStyle?.width === "number"
              ? a.borderStyle.width
              : undefined,
          quadPoints: a.quadPoints
            ? Array.from(a.quadPoints as ArrayLike<number>)
            : undefined,
          inkList: a.inkLists
            ? (a.inkLists as ArrayLike<number>[]).map((l) => Array.from(l))
            : undefined,
          line: a.lineCoordinates
            ? [
                a.lineCoordinates[0],
                a.lineCoordinates[1],
                a.lineCoordinates[2],
                a.lineCoordinates[3],
              ]
            : undefined,
          arrow: endings.some((e) => /Arrow/i.test(e)),
          name: a.name || undefined,
        };
        const spec = rawToSpec(raw);
        if (spec) out.push(spec);
      }
    }
    return out;
  });
}
