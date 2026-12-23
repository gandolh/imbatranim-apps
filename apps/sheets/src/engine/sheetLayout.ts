import type ExcelJS from "exceljs";
import type { IColumnData, IFreeze, IRange, IRowData, IWorksheetData } from "@univerjs/presets";

const PIXELS_PER_CHARACTER = 7;
const PIXELS_PER_POINT = 96 / 72;
const UNIVER_ROW_HEIGHT = 24;
const EXCELJS_LEAVES_OUT = 9;

function toExcelWidth(pixels: number): number {
  const width = pixels / PIXELS_PER_CHARACTER;
  return width === EXCELJS_LEAVES_OUT ? width + 0.001 : width;
}

function readFreeze(ws: ExcelJS.Worksheet): IFreeze | undefined {
  const view = ws.views?.find((v): v is ExcelJS.WorksheetViewFrozen => v.state === "frozen");
  const { xSplit = 0, ySplit = 0 } = view ?? {};
  if (!xSplit && !ySplit) return undefined;
  return { xSplit, startColumn: xSplit || -1, ySplit, startRow: ySplit || -1 };
}

export function readLayout(
  ws: ExcelJS.Worksheet,
  { rowCount, columnCount }: { rowCount: number; columnCount: number },
): Partial<IWorksheetData> {
  const columnData: Record<number, Partial<IColumnData>> = {};
  for (let c = 0; c < columnCount; c++) {
    const column = ws.columns?.[c];
    const width = column?.width || ws.properties?.defaultColWidth;
    if (!width && !column?.hidden) continue;
    columnData[c] = {
      ...(width && { w: Math.round(width * PIXELS_PER_CHARACTER) }),
      ...(column?.hidden && { hd: 1 }),
    };
  }

  const rowData: Record<number, Partial<IRowData>> = {};
  for (let r = 0; r < Math.min(rowCount, ws.rowCount); r++) {
    const row = ws.findRow(r + 1);
    if (!row?.height && !row?.hidden) continue;
    rowData[r] = {
      ...(row.height && { h: row.height * PIXELS_PER_POINT, ia: 0 }),
      ...(row.hidden && { hd: 1 }),
    };
  }

  const freeze = readFreeze(ws);
  return { columnData, rowData, ...(freeze && { freeze }) };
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

export function writeLayout(ws: ExcelJS.Worksheet, sheet: Partial<IWorksheetData>): void {
  const columns = (sheet.columnData ?? {}) as Record<string, Partial<IColumnData>>;
  for (const [c, column] of Object.entries(columns)) {
    if (column.w) ws.getColumn(Number(c) + 1).width = toExcelWidth(column.w);
    if (column.hd) ws.getColumn(Number(c) + 1).hidden = true;
  }
  const rows = (sheet.rowData ?? {}) as Record<string, Partial<IRowData>>;
  const defaultHeight = sheet.defaultRowHeight ?? UNIVER_ROW_HEIGHT;
  for (const [r, { h = defaultHeight, ia, hd }] of Object.entries(rows)) {
    if (ia !== 0 && !hd) continue;
    const row = ws.getRow(Number(r) + 1);
    const excelJsLeavesItOut = !row.hasValues;
    if (ia === 0 || excelJsLeavesItOut) row.height = h / PIXELS_PER_POINT;
    if (hd) row.hidden = true;
  }
  for (const { startRow, startColumn, endRow, endColumn } of sheet.mergeData ?? []) {
    if (startRow === endRow && startColumn === endColumn) continue;
    ws.mergeCellsWithoutStyle(startRow + 1, startColumn + 1, endRow + 1, endColumn + 1);
  }
  const { xSplit = 0, ySplit = 0, startColumn = 0, startRow = 0 } = sheet.freeze ?? {};
  if (xSplit > 0 || ySplit > 0) {
    ws.views = [{ state: "frozen", xSplit: xSplit > 0 ? startColumn : 0, ySplit: ySplit > 0 ? startRow : 0 }];
  }
}
