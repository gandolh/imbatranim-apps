import type ExcelJS from "exceljs";
import type { ICellData, IStyleData, IWorkbookData } from "@univerjs/presets";
import type { Rows } from "./arrays";
import { hexToArgb, type Palette, type PaletteColor } from "./palette";

export const EDGES = [
  { univer: "t", excel: "top" },
  { univer: "r", excel: "right" },
  { univer: "b", excel: "bottom" },
  { univer: "l", excel: "left" },
] as const;

type Edge = (typeof EDGES)[number]["univer"];
type Side = { s: number; cl: { rgb: string } };
type Sides = Partial<Record<Edge, Side>>;
type AccountingUnderline = "singleAccounting" | "doubleAccounting";

// What a cell's format says in Excel and Univer has no word for. Each rests on what the cell had beside it when it was
// read: a person's own choice in Sheets takes it away.
type OwnLook = {
  fill?: ExcelJS.Fill;
  across?: ExcelJS.Alignment["horizontal"];
  down?: ExcelJS.Alignment["vertical"];
  indent?: { by: number; at?: number };
  shrinks?: true;
  turn?: ExcelJS.Alignment["textRotation"];
  readingOrder?: ExcelJS.Alignment["readingOrder"];
  underline?: AccountingUnderline;
  lines?: Partial<Record<Edge, { kind: ExcelJS.BorderStyle; s: number; color: string }>>;
  diagonal?: Partial<ExcelJS.BorderDiagonal>;
  open?: true;
  hidesFormula?: true;
  plain?: true;
};

// Inside the cell's style and not in its `custom` field: Univer empties that one when somebody clears the cell, and in
// Excel a cell's format stays then.
type StyleWithOwn = IStyleData & { own?: OwnLook };

function ownLook(style: IStyleData): OwnLook {
  return (style as StyleWithOwn).own ?? {};
}

function withOwnLook<Style extends IStyleData>(style: Style, look: OwnLook): Style {
  return Object.keys(look).length > 0 ? { ...style, own: look } : style;
}

const PLACES_ACROSS: ReadonlySet<unknown> = new Set(["fill", "centerContinuous", "justify", "distributed"]);
const PLACES_DOWN: ReadonlySet<unknown> = new Set(["justify", "distributed"]);
const FOLDED_LINES: ReadonlySet<unknown> = new Set([
  "dashDot",
  "dashDotDot",
  "mediumDashed",
  "mediumDashDot",
  "mediumDashDotDot",
  "slantDashDot",
]);
const PLAIN_UNDERLINE = { singleAccounting: true, doubleAccounting: "double" } as const;

// The saved workbook has a theme of its own, so a colour is kept as RGB.
function asRgb(color: PaletteColor | undefined, palette: Palette): { argb: string } | undefined {
  const argb = hexToArgb(palette(color));
  return argb ? { argb } : undefined;
}

function readFill(fill: ExcelJS.Fill | undefined, palette: Palette): ExcelJS.Fill | undefined {
  if (fill?.type === "gradient") {
    const stops = fill.stops.flatMap(({ position, color }) => {
      const rgb = asRgb(color, palette);
      return rgb ? [{ position, color: rgb }] : [];
    });
    return stops.length === fill.stops.length ? { ...fill, stops } : undefined;
  }
  if (!fill?.pattern || fill.pattern === "none" || fill.pattern === "solid") return undefined;
  const fgColor = asRgb(fill.fgColor, palette);
  const bgColor = asRgb(fill.bgColor, palette);
  return { type: "pattern", pattern: fill.pattern, ...(fgColor && { fgColor }), ...(bgColor && { bgColor }) };
}

function readLines(border: Partial<ExcelJS.Borders> | undefined, sides: Sides | undefined, palette: Palette): OwnLook {
  const lines: OwnLook["lines"] = {};
  for (const { univer, excel } of EDGES) {
    const kind = border?.[excel]?.style;
    const side = sides?.[univer];
    if (kind && side && FOLDED_LINES.has(kind)) lines[univer] = { kind, s: side.s, color: side.cl.rgb };
  }
  const { style, color, up, down } = border?.diagonal ?? {};
  const rgb = asRgb(color, palette) ?? { argb: "FF000000" };
  return {
    ...(Object.keys(lines).length > 0 && { lines }),
    ...(style && (up || down) && { diagonal: { style, color: rgb, up: !!up, down: !!down } }),
  };
}

export type LookReader = <Style extends IStyleData>(excel: Partial<ExcelJS.Style>, style: Style) => Style;

// ExcelJS takes "0", an order that follows the text, for one from the left. Google's files say "0" of every cell.
const ORDER_FROM_TEXT = /\sreadingOrder="0"/;

export function lookReader(palette: Palette, stylesXml = ""): LookReader {
  const isLeftToRightSure = !ORDER_FROM_TEXT.test(stylesXml);
  return ({ fill, font, alignment, border, protection }, style) => {
    const { horizontal, vertical, indent, shrinkToFit, textRotation, readingOrder } = alignment ?? {};
    const kept = readFill(fill, palette);
    const underline = font?.underline;
    return withOwnLook(style, {
      ...(kept && { fill: kept }),
      ...(PLACES_ACROSS.has(horizontal) && { across: horizontal }),
      ...(PLACES_DOWN.has(vertical) && { down: vertical }),
      ...(indent && { indent: { by: indent, ...(style.ht && { at: style.ht }) } }),
      ...(shrinkToFit && { shrinks: true }),
      ...(textRotation && !style.tr && { turn: textRotation }),
      ...((readingOrder === "rtl" || (readingOrder === "ltr" && isLeftToRightSure)) && { readingOrder }),
      ...((underline === "singleAccounting" || underline === "doubleAccounting") && { underline }),
      ...readLines(border, style.bd as Sides | undefined, palette),
      ...readProtection(protection),
    });
  };
}

function readProtection(protection: Partial<ExcelJS.Protection> | undefined): OwnLook {
  return {
    ...(protection?.locked === false && { open: true }),
    ...(protection?.hidden && { hidesFormula: true }),
  };
}

// A merged cell's other cells have lines, and are open or closed like it. Nothing else of them shows.
export function lookInsideMerge(
  { border, protection }: Partial<ExcelJS.Style>,
  bd: Sides | undefined,
  palette: Palette,
): IStyleData | undefined {
  const look = { ...readLines(border, bd, palette), ...readProtection(protection) };
  const style = withOwnLook<IStyleData>(bd ? { bd } : {}, look);
  return Object.keys(style).length > 0 ? style : undefined;
}

// Adds to what Univer's own fields have given the cell, where they have left room for it.
export function writeLook(excel: Partial<ExcelJS.Style>, style: IStyleData): void {
  const look = ownLook(style);
  if (look.fill && !excel.fill) excel.fill = look.fill;

  if (look.underline && excel.font?.underline === PLAIN_UNDERLINE[look.underline]) {
    excel.font = { ...excel.font, underline: look.underline };
  }

  const alignment: Partial<ExcelJS.Alignment> = {
    ...(look.across && { horizontal: look.across }),
    ...(look.down && { vertical: look.down }),
    ...excel.alignment,
    ...(look.indent && (style.ht || undefined) === look.indent.at && { indent: look.indent.by }),
    ...(look.shrinks && { shrinkToFit: true }),
    ...(look.turn && !style.tr && { textRotation: look.turn }),
    ...(look.readingOrder && { readingOrder: look.readingOrder }),
  };
  if (Object.keys(alignment).length > 0) excel.alignment = alignment;

  const border: Partial<ExcelJS.Borders> = {
    ...excel.border,
    ...(look.diagonal && { diagonal: look.diagonal }),
  };
  for (const { univer, excel: edge } of EDGES) {
    const was = look.lines?.[univer];
    const now = style.bd?.[univer];
    const isAsRead = was && now?.s === was.s && hexToArgb(now.cl?.rgb ?? undefined) === hexToArgb(was.color);
    if (isAsRead) border[edge] = { ...border[edge], style: was.kind };
  }
  if (Object.keys(border).length > 0) excel.border = border;

  // ExcelJS writes an empty cell only when it has a style, and without the cell Excel would show the column's.
  const isPlain = look.plain && !excel.font && !excel.fill && !excel.alignment && !excel.border && !excel.numFmt;
  if (look.open || look.hidesFormula || isPlain) {
    excel.protection = { locked: !look.open, ...(look.hidesFormula && { hidden: true }) };
  }
}

// Marks a cell that the file has in a styled row or column: what it doesn't say of its look is plain.
export function asInFile(style: ICellData["s"]): IStyleData {
  const own = typeof style === "object" && style !== null ? style : {};
  return withOwnLook(own, { ...ownLook(own), plain: true });
}

// Any other cell takes the look of its row or column under its own, as in Excel.
export function onLine(style: IStyleData | undefined, line: IStyleData | undefined): IStyleData | undefined {
  if (!line || (style && ownLook(style).plain)) return style;
  return withOwnLook({ ...line, ...style }, { ...ownLook(line), ...(style && ownLook(style)) });
}

const SET_CELLS = "sheet.mutation.set-range-values";
const UNDO = "univer.command.undo";

type SetCells = { id: string; params?: { subUnitId?: string; trigger?: string; cellValue?: Rows<ICellData | null> } };
export type LiveCells = {
  getStyles: () => {
    getStyleByCell: (cell: ICellData | null | undefined) => IStyleData | null | undefined;
    setValue: (style: IStyleData) => string | undefined;
  };
  getSheetBySheetId: (id: string) =>
    | {
        getCellMatrix: () => {
          getValue: (row: number, column: number) => ICellData | null | undefined;
          setValue: (row: number, column: number, cell: ICellData) => void;
        };
      }
    | null
    | undefined;
};

export function hasOwnLooks({ sheets = {} }: Partial<IWorkbookData>): boolean {
  const isKept = ({ s }: ICellData) => typeof s === "object" && s !== null && "own" in s;
  return Object.values(sheets).some(({ cellData = {} }) => {
    const rows: Rows<ICellData> = cellData;
    return Object.values(rows).some((row) => Object.values(row).some(isKept));
  });
}

// Univer gives a cell only the parts of a style that it knows, so a deleted row that an undo brings back, a pasted cell
// and an added row come without the app's own part. Undo names a cell's whole style, and any other change a part of it.
export function carryLooks(workbook: LiveCells, { id, params }: SetCells): void {
  const { subUnitId = "", trigger, cellValue } = params ?? {};
  const cells = id === SET_CELLS && cellValue ? workbook.getSheetBySheetId(subUnitId)?.getCellMatrix() : undefined;
  if (!cells) return;
  const styles = workbook.getStyles();
  for (const [row, columns] of Object.entries(cellValue ?? {})) {
    for (const [column, given] of Object.entries(columns)) {
      if (!given?.s) continue;
      const { own }: StyleWithOwn = styles.getStyleByCell(given) ?? {};
      if (!own && trigger !== UNDO) continue;
      const cell = cells.getValue(Number(row), Number(column)) ?? {};
      const { own: now, ...style }: StyleWithOwn = styles.getStyleByCell(cell) ?? {};
      if (JSON.stringify(now) === JSON.stringify(own)) continue;
      const s = own || Object.keys(style).length > 0 ? styles.setValue(withOwnLook(style, own ?? {})) : undefined;
      cells.setValue(Number(row), Number(column), { ...cell, s });
    }
  }
}
