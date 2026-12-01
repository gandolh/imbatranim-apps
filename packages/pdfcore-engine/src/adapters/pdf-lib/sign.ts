import type {
  Sign,
  PlaceSignatureOptions,
  SignatureMark,
} from "../../capabilities/Sign.js";
import { PdfEngineError } from "../../api/errors.js";
import type { Annotate } from "../../capabilities/Annotate.js";
import type { Forms } from "../../capabilities/Forms.js";
import type { Point, Rect } from "../../api/types.js";

export class SignAdapter implements Sign {
  private readonly annotate: Annotate;
  private readonly forms: Forms;

  constructor(annotate: Annotate, forms: Forms) {
    this.annotate = annotate;
    this.forms = forms;
  }

  place(opts: PlaceSignatureOptions): void {
    this.#placeMark(opts.page, opts.rect, opts.mark);
  }

  fillSignatureField(name: string, mark: SignatureMark): void {
    const field = this.forms.get(name);
    if (!field) {
      throw new PdfEngineError(
        `Sign.fillSignatureField: no field named "${name}".`,
      );
    }
    if (field.type !== "signature") {
      throw new PdfEngineError(
        `Sign.fillSignatureField: field "${name}" is a ${field.type} field, not a signature field.`,
      );
    }
    this.#placeMark(field.page, field.rect, mark);
  }

  #placeMark(page: number, rect: Rect, mark: SignatureMark): void {
    if (mark.kind === "image") {
      this.annotate.add({
        type: "stamp",
        page,
        rect,
        image: mark.image,
        name: "Signature",
      });
      return;
    }
    this.annotate.add({
      type: "ink",
      page,
      paths: fitPathsToRect(mark.paths, rect),
      ...(mark.width !== undefined ? { width: mark.width } : {}),
    });
  }
}

function fitPathsToRect(paths: Point[][], rect: Rect): Point[][] {
  const [x1, y1, x2, y2] = rect;
  const rx = Math.min(x1, x2);
  const ry = Math.min(y1, y2);
  const rw = Math.abs(x2 - x1);
  const rh = Math.abs(y2 - y1);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const stroke of paths) {
    for (const p of stroke) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }
  if (!Number.isFinite(minX)) return [];

  const bw = maxX - minX;
  const bh = maxY - minY;
  const mapX = (x: number): number =>
    bw > 0 ? rx + ((x - minX) / bw) * rw : rx + rw / 2;
  const mapY = (y: number): number =>
    bh > 0 ? ry + ((y - minY) / bh) * rh : ry + rh / 2;

  return paths.map((stroke) =>
    stroke.map((p) => ({ x: mapX(p.x), y: mapY(p.y) })),
  );
}
