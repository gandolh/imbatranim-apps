import type ExcelJS from "exceljs";
import type {
  IWorkbookData,
  ICellData,
  IDocumentData,
  IStyleData,
  ITextStyle,
  IWorksheetData,
} from "@univerjs/presets";
import { cellValue, hasLines, resolveStyle, textRuns, toDocument, univerValue } from "./cellText";
import { EDGES, lookInsideMerge, lookReader, onLine, writeLook, type LookReader } from "./cellLook";
import { inReportOrder, inspectXlsx, type LossyFeature, type SetForPaper } from "./xlsxScan";
import { parseRange, rangeName, SheetExtents } from "./extent";
import { fromExcelNames, toExcelNames } from "./functionNames";
import { attachLinks, writeLinks, type CellLink, type LinkedCell } from "./links";
import { hexToArgb, readPalette, type Palette, type PaletteColor } from "./palette";
import { lineStyle, Merges, readLayout, sheetState, writeLayout, type StyleOf } from "./sheetLayout";
import { lockElements, placeLock } from "./lock";
import { pageBreaks, placePrinted, printedNames } from "./printedCells";
import type { Elements } from "./sheetElements";
import { renameInFormula, renameInLink, sheetNames } from "./sheetNames";
import { markCellsOfStyledLines } from "./styledLines";

export type ParseResult = {
  workbook: Partial<IWorkbookData>;
  lossy: LossyFeature[];
};

async function loadExcelJS(): Promise<typeof ExcelJS> {
  const mod = (await import("exceljs")) as unknown as {
    default?: typeof ExcelJS;
  } & typeof ExcelJS;
  return mod.default ?? mod;
}

const H_LEFT = 1;
const H_CENTER = 2;
const H_RIGHT = 3;
const V_TOP = 1;
const V_MIDDLE = 2;
const V_BOTTOM = 3;
const WRAP_OVERFLOW = 1;
const WRAP_CLIP = 2;
const WRAP_WRAP = 3;
const LOWERED = 2;
const RAISED = 3;
const DOUBLE_LINE = 10;
const B_NONE = 0;
const B_THIN = 1;
const B_HAIR = 2;
const B_DOTTED = 3;
const B_DASHED = 4;
const B_DOUBLE = 7;
const B_MEDIUM = 8;
const B_THICK = 13;

const BORDER_TO_UNIVER: Record<string, number> = {
  thin: B_THIN,
  hair: B_HAIR,
  dotted: B_DOTTED,
  dashed: B_DASHED,
  double: B_DOUBLE,
  medium: B_MEDIUM,
  thick: B_THICK,
  dashDot: B_DASHED,
  dashDotDot: B_DASHED,
  mediumDashed: B_MEDIUM,
  mediumDashDot: B_MEDIUM,
  mediumDashDotDot: B_MEDIUM,
  slantDashDot: B_MEDIUM,
};
const UNIVER_TO_BORDER: Record<number, ExcelJS.BorderStyle> = {
  [B_THIN]: "thin",
  [B_HAIR]: "hair",
  [B_DOTTED]: "dotted",
  [B_DASHED]: "dashed",
  [B_DOUBLE]: "double",
  [B_MEDIUM]: "medium",
  [B_THICK]: "thick",
};

const DEFAULT_FONT = { name: "Calibri", size: 11 };
const BLACK = "#000000";
const DARK_1 = 1;

// Every ordinary cell of an Excel file has the theme's first dark colour. Said out loud, each would carry a style.
function isOrdinaryBlack({ theme }: PaletteColor, hex: string): boolean {
  return theme === DARK_1 && hex === BLACK;
}

function fontToStyle(font: Partial<ExcelJS.Font> | undefined, palette: Palette): ITextStyle {
  const st: ITextStyle = {};
  if (font?.bold) st.bl = 1;
  if (font?.italic) st.it = 1;
  if (font?.underline && font.underline !== "none") {
    st.ul = { s: 1, ...(String(font.underline).startsWith("double") && { t: DOUBLE_LINE }) };
  }
  if (font?.strike) st.st = { s: 1 };
  if (font?.vertAlign === "subscript") st.va = LOWERED;
  if (font?.vertAlign === "superscript") st.va = RAISED;
  if (font?.name) st.ff = font.name;
  if (typeof font?.size === "number" && font.size > 0) st.fs = font.size;
  const fontColor = palette(font?.color);
  if (font?.color && fontColor && !isOrdinaryBlack(font.color, fontColor)) st.cl = { rgb: fontColor };
  return st;
}

function isDefaultFont(font: Partial<ExcelJS.Font> | undefined, palette: Palette): boolean {
  const { ff, fs, ...own } = fontToStyle(font, palette);
  const named = ff === DEFAULT_FONT.name && fs === DEFAULT_FONT.size;
  return named && font?.scheme === "minor" && Object.keys(own).length === 0;
}

type Look = Partial<ExcelJS.Style>;

function cellFontToStyle(cell: Look, palette: Palette): ITextStyle {
  return isDefaultFont(cell.font, palette) ? {} : fontToStyle(cell.font, palette);
}

function cellToUniverStyle(cell: Look, palette: Palette, withLook: LookReader): IStyleData | undefined {
  const st: IStyleData = cellFontToStyle(cell, palette);

  const fill = cell.fill;
  if (fill && fill.type === "pattern" && fill.pattern === "solid") {
    const bg = palette(fill.fgColor);
    if (bg) st.bg = { rgb: bg };
  }

  const align = cell.alignment;
  if (align?.horizontal === "left") st.ht = H_LEFT;
  else if (align?.horizontal === "center") st.ht = H_CENTER;
  else if (align?.horizontal === "right") st.ht = H_RIGHT;
  if (align?.vertical === "top") st.vt = V_TOP;
  else if (align?.vertical === "middle") st.vt = V_MIDDLE;
  else if (align?.vertical === "bottom") st.vt = V_BOTTOM;
  if (align?.wrapText) st.tb = WRAP_WRAP;
  // Excel counts an angle upwards and Univer downwards. Univer turns wrapped lines as one block that is as wide as the
  // cell, and a low row cuts it, so such text opens level.
  if (align?.textRotation === "vertical") st.tr = { a: 0, v: 1 };
  else if (align?.textRotation && !align.wrapText) st.tr = { a: -align.textRotation };

  const borders = cellToUniverBorders(cell, palette);
  if (borders) st.bd = borders;

  const nf = cell.numFmt;
  if (nf && nf !== "General") st.n = { pattern: nf };
  const looks = withLook(cell, st);
  return Object.keys(looks).length ? looks : undefined;
}

type Sides = Partial<Record<(typeof EDGES)[number]["univer"], { s: number; cl: { rgb: string } }>>;

function cellToUniverBorders(cell: Look, palette: Palette): Sides | undefined {
  const src = cell.border;
  if (!src) return undefined;
  const bd: Sides = {};
  for (const edge of EDGES) {
    const side = src[edge.excel];
    if (!side?.style) continue;
    const s = BORDER_TO_UNIVER[side.style] ?? B_THIN;
    if (s === B_NONE) continue;
    bd[edge.univer] = { s, cl: { rgb: palette(side.color) ?? BLACK } };
  }
  return Object.keys(bd).length ? bd : undefined;
}

function dateToExcelSerial(d: Date): number {
  return 25569 + d.getTime() / (24 * 3600 * 1000);
}

function richTextToUniver(
  cell: ExcelJS.Cell,
  richText: ExcelJS.RichText[],
  palette: Palette,
): Pick<ICellData, "v" | "p"> {
  const cellStyle = cellFontToStyle(cell, palette);
  const runs = richText.map(({ text, font }) => {
    if (!font) return { text, style: cellStyle };
    const style = fontToStyle(font, palette);
    if (!cellStyle.ff && style.ff === DEFAULT_FONT.name) delete style.ff;
    if (!cellStyle.fs && style.fs === DEFAULT_FONT.size) delete style.fs;
    return { text, style };
  });
  const text = runs.map((run) => run.text).join("");
  const plain = runs.every((run) => JSON.stringify(run.style) === JSON.stringify(cellStyle));
  return plain && !hasLines(text) ? { v: text } : { p: toDocument(runs) };
}

type CellValue = Pick<ICellData, "v" | "t" | "f" | "p" | "ref" | "custom">;
type ArrayRange = { shareType?: string; ref?: string };

function cellValueToUniver(cell: ExcelJS.Cell, palette: Palette): CellValue {
  const v = cell.value;
  if (v == null) return {};
  if (typeof v === "object") {
    if ("formula" in v || "sharedFormula" in v) {
      const formula = cell.formula;
      const out: CellValue = formula ? { f: "=" + fromExcelNames(formula) } : {};
      const { shareType, ref } = v as ArrayRange;
      if (formula && shareType === "array" && ref) out.ref = ref;
      const result = cell.result;
      if (result != null && typeof result !== "object") Object.assign(out, univerValue(result));
      return out;
    }
    if ("richText" in v && Array.isArray(v.richText)) {
      return richTextToUniver(cell, v.richText, palette);
    }
    if ("error" in v) return { v: v.error, custom: { error: true } };
    if (v instanceof Date) return { v: dateToExcelSerial(v) };
    return {};
  }
  return typeof v === "string" ? richTextToUniver(cell, [{ text: v }], palette) : univerValue(v);
}

function isInsideMerge(cell: ExcelJS.Cell): boolean {
  return cell.isMerged && cell.master !== cell;
}

function cellToUniver(cell: ExcelJS.Cell, palette: Palette, withLook: LookReader): ICellData | undefined {
  if (isInsideMerge(cell)) {
    const style = lookInsideMerge(cell, cellToUniverBorders(cell, palette), palette);
    return style && { s: style };
  }
  const style = cellToUniverStyle(cell, palette, withLook);
  const uc: ICellData = { ...cellValueToUniver(cell, palette), ...(style && { s: style }) };
  return Object.keys(uc).length ? uc : undefined;
}

const FACTS = [
  "creator",
  "title",
  "subject",
  "keywords",
  "description",
  "category",
  "contentStatus",
  "language",
  "company",
  "manager",
] as const;
type About = Partial<Record<(typeof FACTS)[number] | "created", string>>;

function readAbout(wb: ExcelJS.Workbook): About | undefined {
  const facts: About = {};
  for (const fact of FACTS) {
    const said = (wb as Partial<Record<typeof fact, string>>)[fact];
    if (said) facts[fact] = said;
  }
  if (wb.created && !Number.isNaN(wb.created.getTime())) facts.created = wb.created.toISOString();
  return Object.keys(facts).length ? facts : undefined;
}

function writeAbout(wb: ExcelJS.Workbook, { created, ...facts }: About = {}): void {
  Object.assign(wb, facts, created && { created: new Date(created) });
}

export async function parse(bytes: ArrayBuffer): Promise<ParseResult> {
  const inspected = await inspectXlsx(bytes);
  const ExcelJSLib = await loadExcelJS();
  const wb = new ExcelJSLib.Workbook();
  await wb.xlsx.load(inspected.bytes);
  const palette = readPalette(inspected.palette);
  const withLook = lookReader(palette, inspected.palette.styles);
  const styleOf: StyleOf = (look) => cellToUniverStyle(look, palette, withLook);

  const sheets: Record<string, Partial<IWorksheetData>> = {};
  const sheetOrder: string[] = [];
  const extents = new SheetExtents();
  const worksheets = new Map<string, ExcelJS.Worksheet>();
  const lossy = [...inspected.lossy];
  const { renamedSheets } = inspected;

  wb.eachSheet((ws, sheetIndex) => {
    const id = `sheet-${sheetIndex}`;
    sheetOrder.push(id);
    worksheets.set(id, ws);
    const cellData: Record<number, Record<number, ICellData>> = {};
    const merges = new Merges();
    const spilling = inspected.spillingArrays.get(ws.name);

    for (let r = 0; r < ws.rowCount; r++) {
      const row = ws.findRow(r + 1);
      for (let c = 0; row && c < row.cellCount; c++) {
        const cell = row.findCell(c + 1);
        if (!cell) continue;
        if (isInsideMerge(cell)) merges.include(cell);
        const uc = cellToUniver(cell, palette, withLook);
        if (!uc) continue;
        if (uc.f) uc.f = renameInFormula(uc.f, renamedSheets);
        (cellData[r] ||= {})[c] = uc;
        extents.include(ws.name, r, c);
        if (uc.f) extents.includeReferences(ws.name, uc.f);
        const array = uc.ref ? parseRange(uc.ref) : null;
        if (array) extents.include(ws.name, array.endRow, array.endColumn);
        if (array && spilling?.has(cell.address)) uc.custom = { ...uc.custom, spills: true };
      }
    }

    const links = inspected.links.get(ws.name);
    if (links && !attachLinks(cellData, links)) lossy.push("hyperlinks");
    for (const row of links && renamedSheets.size > 0 ? Object.values(cellData) : []) {
      for (const { custom } of Object.values(row)) {
        if (custom?.link) custom.link = renameInLink(custom.link as CellLink, renamedSheets);
      }
    }

    const mergeData = merges.ranges();
    for (const { endRow, endColumn } of mergeData) extents.include(ws.name, endRow, endColumn);
    sheets[id] = { id, name: ws.name, cellData, mergeData, hidden: ws.state === "visible" ? 0 : 1 };
  });
  for (const [id, ws] of worksheets) {
    const size = extents.size(ws.name);
    const inXml = { ownRowHeight: inspected.ownRowHeights.has(ws.name), collapsed: inspected.collapsed.get(ws.name) };
    const layout = readLayout(ws, size, inXml, { palette, styleOf });
    const forPaper = inspected.forPaper.get(ws.name);
    Object.assign(sheets[id], size, layout, forPaper && { custom: { ...layout.custom, ...forPaper } });
  }
  const nameById = Object.fromEntries([...worksheets].map(([id, ws]) => [id, ws.name]));
  for (const [id, ws] of worksheets) {
    const printed = inspected.printed.get(ws.name);
    if (printed) placePrinted(sheets[id], printed, nameById);
    const lock = inspected.locks.get(ws.name);
    if (lock) placeLock(sheets[id], lock);
  }
  const loaded = [...worksheets].map(([id, ws]): [ExcelJS.Worksheet, Partial<IWorksheetData>] => [ws, sheets[id]]);
  await markCellsOfStyledLines(inspected.bytes, loaded, styleOf);
  const [first] = sheetOrder;
  if (first && sheetOrder.every((id) => sheets[id].hidden)) sheets[first].hidden = 0;

  if (sheetOrder.length === 0) {
    sheets["sheet-1"] = { id: "sheet-1", name: "Sheet1", cellData: {} };
    sheetOrder.push("sheet-1");
  }

  const about = readAbout(wb);
  const { workbookLock: lock } = inspected;
  const custom = { ...(about && { about }), ...(lock && { lock }) };
  const marks = Object.keys(custom).length > 0 && { custom };
  return {
    workbook: { id: "imbatranim-sheets", name: "Workbook", sheetOrder, sheets, ...marks },
    lossy: inReportOrder(lossy),
  };
}

function decorationOn(d: IStyleData["ul" | "st"]): boolean {
  return !!d && typeof d === "object" && d.s === 1;
}

function rgbOf(color: unknown): string | undefined {
  if (!color || typeof color !== "object") return undefined;
  const rgb = (color as { rgb?: unknown }).rgb;
  return typeof rgb === "string" ? rgb : undefined;
}

function styleToFont(st: ITextStyle | undefined): Partial<ExcelJS.Font> | undefined {
  if (!st) return undefined;
  const font: Partial<ExcelJS.Font> = {};
  if (st.bl) font.bold = true;
  if (st.it) font.italic = true;
  if (decorationOn(st.ul)) font.underline = st.ul?.t === DOUBLE_LINE ? "double" : true;
  if (decorationOn(st.st)) font.strike = true;
  if (st.va === LOWERED) font.vertAlign = "subscript";
  else if (st.va === RAISED) font.vertAlign = "superscript";
  if (typeof st.ff === "string" && st.ff) font.name = st.ff;
  if (typeof st.fs === "number" && st.fs > 0) font.size = st.fs;
  const cl = hexToArgb(rgbOf(st.cl));
  if (cl) font.color = { argb: cl };
  return Object.keys(font).length ? font : undefined;
}

function documentToExcel(
  document: IDocumentData,
  cellStyle: IStyleData | undefined,
): string | ExcelJS.CellRichTextValue {
  const cellFont = styleToFont(cellStyle);
  const runs = textRuns(document).map(({ text, style }) => ({ text, font: styleToFont(style) }));
  if (runs.every(({ font }) => JSON.stringify(font) === JSON.stringify(cellFont))) {
    return runs.map((run) => run.text).join("");
  }
  return {
    richText: runs.map(({ text, font }) =>
      font || cellFont ? { text, font: { ...DEFAULT_FONT, ...font } } : { text },
    ),
  };
}

function applyUniverStyle(cell: Look, st: IStyleData | undefined): void {
  if (!st) return;

  const font = styleToFont(st);
  if (font) cell.font = font;

  const bgArgb = hexToArgb(rgbOf(st.bg));
  if (bgArgb) {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bgArgb } };
  }

  const alignment: Partial<ExcelJS.Alignment> = {};
  if (st.ht === H_LEFT) alignment.horizontal = "left";
  else if (st.ht === H_CENTER) alignment.horizontal = "center";
  else if (st.ht === H_RIGHT) alignment.horizontal = "right";
  if (st.vt === V_TOP) alignment.vertical = "top";
  else if (st.vt === V_MIDDLE) alignment.vertical = "middle";
  else if (st.vt === V_BOTTOM) alignment.vertical = "bottom";
  if (st.tb === WRAP_WRAP) alignment.wrapText = true;
  else if (st.tb === WRAP_OVERFLOW || st.tb === WRAP_CLIP) alignment.wrapText = false;
  if (st.tr?.v) alignment.textRotation = "vertical";
  else if (st.tr?.a) alignment.textRotation = -st.tr.a;
  if (Object.keys(alignment).length) cell.alignment = alignment;

  const border = univerToExcelBorders(st.bd);
  if (border) cell.border = border;

  if (st.n && typeof st.n === "object" && st.n.pattern) cell.numFmt = st.n.pattern;
  writeLook(cell, st);
}

function toExcelStyle(st: IStyleData): Look {
  const look: Look = {};
  applyUniverStyle(look, st);
  return look;
}

const EXCEL_ERRORS: ReadonlySet<unknown> = new Set<ExcelJS.CellErrorValue["error"]>([
  "#N/A",
  "#REF!",
  "#NAME?",
  "#DIV/0!",
  "#NULL!",
  "#VALUE!",
  "#NUM!",
]);

function isExcelError(value: unknown): value is ExcelJS.CellErrorValue["error"] {
  return EXCEL_ERRORS.has(value);
}

function univerToExcelBorders(bd: IStyleData["bd"]): Partial<ExcelJS.Borders> | undefined {
  if (!bd || typeof bd !== "object") return undefined;
  const out: Record<string, ExcelJS.Border> = {};
  for (const edge of EDGES) {
    const side = (bd as Record<string, unknown>)[edge.univer];
    if (!side || typeof side !== "object") continue;
    const s = (side as { s?: unknown }).s;
    if (typeof s !== "number" || s === B_NONE) continue;
    const style = UNIVER_TO_BORDER[s] ?? "thin";
    const argb = hexToArgb(rgbOf((side as { cl?: unknown }).cl)) ?? "FF000000";
    out[edge.excel] = { style, color: { argb } };
  }
  return Object.keys(out).length ? out : undefined;
}

export async function serialize(snapshot: IWorkbookData): Promise<ArrayBuffer> {
  const ExcelJSLib = await loadExcelJS();
  const wb = new ExcelJSLib.Workbook();
  writeAbout(wb, snapshot.custom?.about as About | undefined);
  const links = new Map<string, LinkedCell[]>();
  const elements = new Map<string, Elements>();
  const sheetIds = snapshot.sheetOrder.filter((id) => snapshot.sheets[id]);
  const { names, renamed } = sheetNames(sheetIds.map((id) => snapshot.sheets[id].name || id));

  for (const [i, sheetId] of sheetIds.entries()) {
    const sd = snapshot.sheets[sheetId];
    const ws = wb.addWorksheet(names[i], { state: sheetState(sd) });
    const linkedCells: LinkedCell[] = [];
    const cellData = sd.cellData ?? {};
    for (const rowKey of Object.keys(cellData)) {
      const r = Number(rowKey);
      const rowCells = cellData[Number(rowKey)] as Record<number, ICellData>;
      for (const colKey of Object.keys(rowCells)) {
        const c = Number(colKey);
        const uc = rowCells[Number(colKey)];
        if (!uc) continue;
        const cell = ws.getCell(r + 1, c + 1);
        const style = resolveStyle(uc.s, snapshot.styles);
        const value = cellValue(uc);
        applyUniverStyle(cell, onLine(style, lineStyle(sd, r, c)));
        if (uc.f) {
          const array: ArrayRange = uc.ref ? { shareType: "array", ref: uc.ref } : {};
          cell.value = {
            ...array,
            formula: toExcelNames(renameInFormula(String(uc.f).replace(/^=/, ""), renamed)),
            result: isExcelError(value) ? { error: value } : (value ?? undefined),
          };
        } else if (uc.p) {
          cell.value = documentToExcel(uc.p, style);
          if (cell.text.includes("\n")) cell.alignment = { ...cell.alignment, wrapText: true };
        } else if (uc.custom?.error && isExcelError(value)) {
          cell.value = { error: value };
        } else if (value !== undefined && value !== null) {
          cell.value = value;
        }
        const link = uc.custom?.link as CellLink | undefined;
        if (link && cell.value !== null && cell.value !== "") {
          const ref = rangeName({ startRow: r, startColumn: c, endRow: r, endColumn: c });
          linkedCells.push({ ref, link: renameInLink(link, renamed) });
        }
      }
    }
    if (linkedCells.length > 0) links.set(ws.name, linkedCells);
    writeLayout(ws, sd, toExcelStyle);
    const { paper, fitToPage }: SetForPaper = sd.custom ?? {};
    if (fitToPage) ws.pageSetup.fitToPage = true;
    const own: Elements = { ...lockElements(sd), ...paper, ...pageBreaks(sd) };
    if (fitToPage || Object.keys(own).length > 0) elements.set(ws.name, own);
  }
  const activeTab = wb.worksheets.findIndex((ws) => ws.state === "visible");
  if (activeTab > 0) {
    wb.views = [{ x: 0, y: 0, width: 12000, height: 24000, firstSheet: 0, activeTab, visibility: "visible" }];
  }

  const written: ArrayBuffer | Uint8Array = await wb.xlsx.writeBuffer();
  const file = written instanceof ArrayBuffer ? written : new Uint8Array(written).buffer;
  const lock = snapshot.custom?.lock as string | undefined;
  const ofWorkbook = { ...(lock && { workbookProtection: lock }), ...printedNames(snapshot, sheetIds, names) };
  return writeLinks(file, links, elements, ofWorkbook);
}
