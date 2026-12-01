import type ExcelJS from "exceljs";
import type { IWorkbookData, ICellData, IStyleData, IWorksheetData } from "@univerjs/presets";
import { inspectXlsx, type LossyFeature } from "./xlsxScan";
import { SheetExtents } from "./extent";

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

function argbToHex(argb?: string | null): string | undefined {
  if (!argb) return undefined;
  const h = argb.replace(/^#/, "");
  return "#" + h.slice(-6).toUpperCase();
}
function hexToArgb(hex?: string | null): string | undefined {
  if (!hex) return undefined;
  return "FF" + hex.replace(/^#/, "").slice(-6).toUpperCase();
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

const EDGES = [
  { univer: "t", excel: "top" },
  { univer: "r", excel: "right" },
  { univer: "b", excel: "bottom" },
  { univer: "l", excel: "left" },
] as const;

function cellToUniverStyle(cell: ExcelJS.Cell): IStyleData | undefined {
  const st: IStyleData = {};
  const font = cell.font;
  if (font?.bold) st.bl = 1;
  if (font?.italic) st.it = 1;
  if (font?.underline) st.ul = { s: 1 };
  if (font?.strike) st.st = { s: 1 };
  if (font?.name) st.ff = font.name;
  if (typeof font?.size === "number" && font.size > 0) st.fs = font.size;
  const fontColor = argbToHex(font?.color?.argb);
  if (fontColor) st.cl = { rgb: fontColor };

  const fill = cell.fill;
  if (fill && fill.type === "pattern" && fill.pattern === "solid") {
    const bg = argbToHex(fill.fgColor?.argb);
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

  const borders = cellToUniverBorders(cell);
  if (borders) st.bd = borders;

  const nf = cell.numFmt;
  if (nf && nf !== "General") st.n = { pattern: nf };
  return Object.keys(st).length ? st : undefined;
}

function cellToUniverBorders(cell: ExcelJS.Cell): IStyleData["bd"] | undefined {
  const src = cell.border;
  if (!src) return undefined;
  const bd: Record<string, { s: number; cl: { rgb: string } }> = {};
  for (const edge of EDGES) {
    const side = src[edge.excel];
    if (!side?.style) continue;
    const s = BORDER_TO_UNIVER[side.style] ?? B_THIN;
    if (s === B_NONE) continue;
    bd[edge.univer] = { s, cl: { rgb: argbToHex(side.color?.argb) ?? "#000000" } };
  }
  return Object.keys(bd).length ? bd : undefined;
}

function dateToExcelSerial(d: Date): number {
  return 25569 + d.getTime() / (24 * 3600 * 1000);
}

function cellValueToUniver(cell: ExcelJS.Cell): Pick<ICellData, "v" | "f"> {
  const v = cell.value;
  if (v == null) return {};
  if (typeof v === "object") {
    if ("formula" in v || "sharedFormula" in v) {
      const formula = cell.formula;
      const out: Pick<ICellData, "v" | "f"> = formula ? { f: "=" + formula } : {};
      const result = (v as { result?: unknown }).result;
      if (result != null && typeof result !== "object") {
        out.v = result as string | number | boolean;
      }
      return out;
    }
    if ("richText" in v && Array.isArray(v.richText)) {
      return { v: v.richText.map((r) => r.text).join("") };
    }
    if ("text" in v) return { v: String((v as { text: unknown }).text) };
    if ("hyperlink" in v) return { v: String((v as { hyperlink: unknown }).hyperlink) };
    if (v instanceof Date) return { v: dateToExcelSerial(v) };
    return {};
  }
  return { v: v };
}

export async function parse(bytes: ArrayBuffer): Promise<ParseResult> {
  const inspected = await inspectXlsx(bytes);
  const ExcelJSLib = await loadExcelJS();
  const wb = new ExcelJSLib.Workbook();
  await wb.xlsx.load(inspected.bytes);

  const sheets: Record<string, Partial<IWorksheetData>> = {};
  const sheetOrder: string[] = [];
  const extents = new SheetExtents();

  wb.eachSheet((ws, sheetIndex) => {
    const id = `sheet-${sheetIndex}`;
    sheetOrder.push(id);
    const cellData: Record<number, Record<number, ICellData>> = {};

    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
        if (cell.isMerged && cell.master !== cell) return;
        const r = rowNumber - 1;
        const c = colNumber - 1;
        const uc: ICellData = { ...cellValueToUniver(cell) };
        const style = cellToUniverStyle(cell);
        if (style) uc.s = style;
        if (uc.v !== undefined || uc.f !== undefined || uc.s !== undefined) {
          (cellData[r] ||= {})[c] = uc;
          extents.include(ws.name, r, c);
          if (typeof uc.f === "string") extents.includeReferences(ws.name, uc.f);
        }
      });
    });

    sheets[id] = { id, name: ws.name, cellData };
  });
  for (const sheet of Object.values(sheets)) Object.assign(sheet, extents.size(sheet.name ?? ""));

  if (sheetOrder.length === 0) {
    sheets["sheet-1"] = { id: "sheet-1", name: "Sheet1", cellData: {} };
    sheetOrder.push("sheet-1");
  }

  return {
    workbook: { id: "imbatranim-sheets", name: "Workbook", sheetOrder, sheets },
    lossy: inspected.lossy,
  };
}

function resolveStyle(raw: ICellData["s"], styles: IWorkbookData["styles"] | undefined): IStyleData | undefined {
  if (!raw) return undefined;
  if (typeof raw === "string") return (styles?.[raw] as IStyleData) ?? undefined;
  return raw;
}

function decorationOn(d: IStyleData["ul" | "st"]): boolean {
  return !!d && typeof d === "object" && d.s === 1;
}

function rgbOf(color: unknown): string | undefined {
  if (!color || typeof color !== "object") return undefined;
  const rgb = (color as { rgb?: unknown }).rgb;
  return typeof rgb === "string" ? rgb : undefined;
}

function applyUniverStyle(cell: ExcelJS.Cell, st: IStyleData | undefined): void {
  if (!st) return;

  const font: Partial<ExcelJS.Font> = {};
  if (st.bl) font.bold = true;
  if (st.it) font.italic = true;
  if (decorationOn(st.ul)) font.underline = true;
  if (decorationOn(st.st)) font.strike = true;
  if (typeof st.ff === "string" && st.ff) font.name = st.ff;
  if (typeof st.fs === "number" && st.fs > 0) font.size = st.fs;
  const cl = hexToArgb(rgbOf(st.cl));
  if (cl) font.color = { argb: cl };
  if (Object.keys(font).length) cell.font = font;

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
  if (Object.keys(alignment).length) cell.alignment = alignment;

  const border = univerToExcelBorders(st.bd);
  if (border) cell.border = border;

  if (st.n && typeof st.n === "object" && st.n.pattern) cell.numFmt = st.n.pattern;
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

  for (const sheetId of snapshot.sheetOrder) {
    const sd = snapshot.sheets[sheetId];
    if (!sd) continue;
    const ws = wb.addWorksheet(sd.name || sheetId);
    const cellData = sd.cellData ?? {};
    for (const rowKey of Object.keys(cellData)) {
      const r = Number(rowKey);
      const rowCells = cellData[Number(rowKey)] as Record<number, ICellData>;
      for (const colKey of Object.keys(rowCells)) {
        const c = Number(colKey);
        const uc = rowCells[Number(colKey)];
        if (!uc) continue;
        const cell = ws.getCell(r + 1, c + 1);
        if (uc.f) {
          cell.value = {
            formula: String(uc.f).replace(/^=/, ""),
            result: uc.v ?? undefined,
          };
        } else if (uc.v !== undefined && uc.v !== null) {
          cell.value = uc.v;
        }
        applyUniverStyle(cell, resolveStyle(uc.s, snapshot.styles));
      }
    }
  }

  const written: ArrayBuffer | Uint8Array = await wb.xlsx.writeBuffer();
  return written instanceof ArrayBuffer ? written : new Uint8Array(written).buffer;
}
