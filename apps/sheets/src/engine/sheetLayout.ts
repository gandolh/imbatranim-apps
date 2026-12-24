import type ExcelJS from "exceljs";
import type { IColumnData, IFreeze, IRange, IRowData, IWorksheetData } from "@univerjs/presets";

const PIXELS_PER_CHARACTER = 7;
const PIXELS_PER_POINT = 96 / 72;
const UNIVER_ROW_HEIGHT = 24;
const EXCELJS_LEAVES_OUT = 9;
const EXCELJS_TAKES_FOR_UNSET = 15;
const DEEPEST_LEVEL = 7;

// What Univer has no word for sits in the `custom` field that it keeps for the app, on a sheet, a row or a column.
type SheetMarks = { ownRowHeight?: boolean; veryHidden?: boolean; summaryBelow?: boolean; summaryRight?: boolean };

function toExcelWidth(pixels: number): number {
  const width = pixels / PIXELS_PER_CHARACTER;
  return width === EXCELJS_LEAVES_OUT ? width + 0.001 : width;
}

function toExcelDefaultHeight(pixels: number): number {
  const height = pixels / PIXELS_PER_POINT;
  return height === EXCELJS_TAKES_FOR_UNSET ? height + 0.001 : height;
}

function readFreeze(ws: ExcelJS.Worksheet): IFreeze | undefined {
  const view = ws.views?.find((v): v is ExcelJS.WorksheetViewFrozen => v.state === "frozen");
  const { xSplit = 0, ySplit = 0 } = view ?? {};
  if (!xSplit && !ySplit) return undefined;
  return { xSplit, startColumn: xSplit || -1, ySplit, startRow: ySplit || -1 };
}

function readMarks(ws: ExcelJS.Worksheet, ownRowHeight: boolean): SheetMarks | undefined {
  const { summaryBelow, summaryRight } = ws.properties?.outlineProperties ?? {};
  const marks: SheetMarks = {
    ...(ownRowHeight && { ownRowHeight }),
    ...(ws.state === "veryHidden" && { veryHidden: true }),
    ...(summaryBelow === false && { summaryBelow }),
    ...(summaryRight === false && { summaryRight }),
  };
  return Object.keys(marks).length ? marks : undefined;
}

export function readLayout(
  ws: ExcelJS.Worksheet,
  { rowCount, columnCount }: { rowCount: number; columnCount: number },
  hasOwnRowHeight: boolean,
): Partial<IWorksheetData> {
  const columnData: Record<number, Partial<IColumnData>> = {};
  for (let c = 0; c < columnCount; c++) {
    const column = ws.columns?.[c];
    const width = column?.width || ws.properties?.defaultColWidth;
    if (!width && !column?.hidden) continue;
    columnData[c] = {
      ...(width && { w: Math.round(width * PIXELS_PER_CHARACTER) }),
      ...(column?.hidden && { hd: 1 }),
      ...(column?.outlineLevel && { custom: { outlineLevel: column.outlineLevel } }),
    };
  }

  const rowData: Record<number, Partial<IRowData>> = {};
  for (let r = 0; r < Math.min(rowCount, ws.rowCount); r++) {
    const row = ws.findRow(r + 1);
    if (!row?.height && !row?.hidden && !row?.outlineLevel) continue;
    rowData[r] = {
      ...(row.height && { h: row.height * PIXELS_PER_POINT, ia: 0 }),
      ...(row.hidden && { hd: 1 }),
      ...(row.outlineLevel && { custom: { outlineLevel: row.outlineLevel } }),
    };
  }

  const freeze = readFreeze(ws);
  const height = hasOwnRowHeight ? ws.properties.defaultRowHeight : 0;
  const custom = readMarks(ws, height > 0);
  return {
    columnData,
    rowData,
    ...(freeze && { freeze }),
    ...(height > 0 && { defaultRowHeight: height * PIXELS_PER_POINT }),
    ...(custom && { custom }),
  };
}

export class Merges {
  private readonly byMaster = new Map<string, IRange>();

  include(cell: ExcelJS.Cell): void {
    const { row, col } = cell.fullAddress;
    const { address, row: top, col: left } = cell.master.fullAddress;
    const merge = this.byMaster.get(address);
    if (merge) {
      merge.endRow = Math.max(merge.endRow, row - 1);
      merge.endColumn = Math.max(merge.endColumn, col - 1);
    } else {
      this.byMaster.set(address, {
        startRow: top - 1,
        startColumn: left - 1,
        endRow: row - 1,
        endColumn: col - 1,
      });
    }
  }

  ranges(): IRange[] {
    return [...this.byMaster.values()];
  }
}

function outlineLevel({ custom }: Partial<IRowData | IColumnData>): number {
  return Number(custom?.outlineLevel ?? 0);
}

// ExcelJS marks a row or column as collapsed when its level reaches the sheet's number, so that one is written higher.
function levelsOf(items: Partial<IRowData | IColumnData>[]): number {
  const highest = items.reduce((level, item) => Math.max(level, outlineLevel(item)), 0);
  return highest && Math.min(highest + 1, DEEPEST_LEVEL);
}

export function sheetState({ hidden, custom }: Partial<IWorksheetData>): ExcelJS.WorksheetState {
  if (!hidden) return "visible";
  return custom?.veryHidden ? "veryHidden" : "hidden";
}

export function forgetVeryHidden({ custom }: Partial<IWorksheetData>): void {
  delete custom?.veryHidden;
}

export function writeLayout(ws: ExcelJS.Worksheet, sheet: Partial<IWorksheetData>): void {
  const columns = (sheet.columnData ?? {}) as Record<string, Partial<IColumnData>>;
  for (const [c, column] of Object.entries(columns)) {
    if (column.w) ws.getColumn(Number(c) + 1).width = toExcelWidth(column.w);
    if (column.hd) ws.getColumn(Number(c) + 1).hidden = true;
    if (outlineLevel(column)) ws.getColumn(Number(c) + 1).outlineLevel = outlineLevel(column);
  }
  const rows = (sheet.rowData ?? {}) as Record<string, Partial<IRowData>>;
  const defaultHeight = sheet.defaultRowHeight ?? UNIVER_ROW_HEIGHT;
  for (const [r, rowData] of Object.entries(rows)) {
    const { h = defaultHeight, ia, hd } = rowData;
    const level = outlineLevel(rowData);
    if (ia !== 0 && !hd && !level) continue;
    const row = ws.getRow(Number(r) + 1);
    const excelJsLeavesItOut = !row.hasValues;
    if (ia === 0 || excelJsLeavesItOut) row.height = h / PIXELS_PER_POINT;
    if (hd) row.hidden = true;
    if (level) row.outlineLevel = level;
  }
  const { ownRowHeight, summaryBelow = true, summaryRight = true }: SheetMarks = sheet.custom ?? {};
  ws.properties.outlineLevelRow = levelsOf(Object.values(rows));
  ws.properties.outlineLevelCol = levelsOf(Object.values(columns));
  if (!summaryBelow || !summaryRight) ws.properties.outlineProperties = { summaryBelow, summaryRight };
  if (ownRowHeight) ws.properties.defaultRowHeight = toExcelDefaultHeight(defaultHeight);
  for (const { startRow, startColumn, endRow, endColumn } of sheet.mergeData ?? []) {
    if (startRow === endRow && startColumn === endColumn) continue;
    ws.mergeCellsWithoutStyle(startRow + 1, startColumn + 1, endRow + 1, endColumn + 1);
  }
  const { xSplit = 0, ySplit = 0, startColumn = 0, startRow = 0 } = sheet.freeze ?? {};
  if (xSplit > 0 || ySplit > 0) {
    ws.views = [{ state: "frozen", xSplit: xSplit > 0 ? startColumn : 0, ySplit: ySplit > 0 ? startRow : 0 }];
  }
}
