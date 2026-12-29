import type ExcelJS from "exceljs";
import type { IColumnData, IFreeze, IRange, IRowData, IStyleData, IWorksheetData } from "@univerjs/presets";
import { hexToArgb, type Palette } from "./palette";
import type { CollapsedMarks } from "./xlsxScan";

const PIXELS_PER_CHARACTER = 7;
const PIXELS_PER_POINT = 96 / 72;
const UNIVER_ROW_HEIGHT = 24;
const EXCELJS_LEAVES_OUT = 9;
const EXCELJS_TAKES_FOR_UNSET = 15;
const DEEPEST_LEVEL = 7;
const USUAL_ZOOM = 100;

// What Univer has no word for sits in the `custom` field that it keeps for the app, on a sheet, a row or a column.
type SheetMarks = {
  ownRowHeight?: boolean;
  veryHidden?: boolean;
  summaryBelow?: boolean;
  summaryRight?: boolean;
  view?: FileView;
};

// How another program shows the sheet. The window opens it as any other: the zoom was chosen for another screen.
type FileView = Partial<
  Pick<
    ExcelJS.WorksheetViewCommon,
    "zoomScale" | "zoomScaleNormal" | "showRowColHeaders" | "showRuler" | "rightToLeft"
  > &
    Pick<ExcelJS.WorksheetViewNormal, "style">
>;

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

function readView(ws: ExcelJS.Worksheet): FileView | undefined {
  const own: FileView = ws.views?.[0] ?? {};
  const { zoomScale, zoomScaleNormal, showRowColHeaders, showRuler, rightToLeft, style } = own;
  const view: FileView = {
    ...(zoomScale && zoomScale !== USUAL_ZOOM && { zoomScale }),
    ...(zoomScaleNormal && zoomScaleNormal !== USUAL_ZOOM && { zoomScaleNormal }),
    ...(showRowColHeaders === false && { showRowColHeaders }),
    ...(showRuler === false && { showRuler }),
    ...(rightToLeft && { rightToLeft }),
    ...((style === "pageBreakPreview" || style === "pageLayout") && { style }),
  };
  return Object.keys(view).length ? view : undefined;
}

function readMarks(ws: ExcelJS.Worksheet, ownRowHeight: boolean): SheetMarks | undefined {
  const { summaryBelow, summaryRight } = ws.properties?.outlineProperties ?? {};
  const view = readView(ws);
  const marks: SheetMarks = {
    ...(ownRowHeight && { ownRowHeight }),
    ...(ws.state === "veryHidden" && { veryHidden: true }),
    ...(summaryBelow === false && { summaryBelow }),
    ...(summaryRight === false && { summaryRight }),
    ...(view && { view }),
  };
  return Object.keys(marks).length ? marks : undefined;
}

type InXml = { ownRowHeight: boolean; collapsed?: CollapsedMarks };

export type StyleOf = (excel: Partial<ExcelJS.Style>) => IStyleData | undefined;

type Line = { outlineLevel?: number; style?: Partial<ExcelJS.Style> };

// Univer has a style for a row and a column too, and would paint the cells that the file has plain.
function readLine(item: Line | undefined, isCollapsed: boolean | undefined, styleOf: StyleOf) {
  const { outlineLevel = 0 } = item ?? {};
  const style = item?.style && styleOf(item.style);
  if (!outlineLevel && !isCollapsed && !style) return undefined;
  const marks = {
    ...(outlineLevel && { outlineLevel }),
    ...(isCollapsed && { collapsed: true }),
    ...(style && { style }),
  };
  return { custom: marks };
}

export function lineStyle({ rowData, columnData }: Partial<IWorksheetData>, row: number, column: number) {
  const style: unknown = rowData?.[row]?.custom?.style ?? columnData?.[column]?.custom?.style;
  return style as IStyleData | undefined;
}

export function readLayout(
  ws: ExcelJS.Worksheet,
  { rowCount, columnCount }: { rowCount: number; columnCount: number },
  { ownRowHeight, collapsed }: InXml,
  { palette, styleOf }: { palette: Palette; styleOf: StyleOf },
): Partial<IWorksheetData> {
  // A group that ends with the sheet's last column has its mark on the one after it, and so has one of rows.
  const pastLast = (last: number, marks?: ReadonlySet<number>) => (marks?.has(last) ? last + 1 : last);
  const columnData: Record<number, Partial<IColumnData>> = {};
  for (let c = 0; c < pastLast(columnCount, collapsed?.columns); c++) {
    const column = ws.columns?.[c];
    const width = column?.width || ws.properties?.defaultColWidth;
    if (!width && !column?.hidden) continue;
    columnData[c] = {
      ...(width && { w: Math.round(width * PIXELS_PER_CHARACTER) }),
      ...(column?.hidden && { hd: 1 }),
      ...readLine(column, collapsed?.columns.has(c), styleOf),
    };
  }

  const rowData: Record<number, Partial<IRowData>> = {};
  for (let r = 0; r < Math.min(pastLast(rowCount, collapsed?.rows), ws.rowCount); r++) {
    const row = ws.findRow(r + 1);
    const marks = readLine(row, collapsed?.rows.has(r), styleOf);
    if (!row?.height && !row?.hidden && !marks) continue;
    rowData[r] = {
      ...(row?.height && { h: row.height * PIXELS_PER_POINT, ia: 0 }),
      ...(row?.hidden && { hd: 1 }),
      ...marks,
    };
  }

  const freeze = readFreeze(ws);
  const height = ownRowHeight ? ws.properties.defaultRowHeight : 0;
  const custom = readMarks(ws, height > 0);
  const tabColor = palette(ws.properties?.tabColor);
  return {
    columnData,
    rowData,
    ...(freeze && { freeze }),
    ...(tabColor && { tabColor }),
    ...(ws.views?.[0]?.showGridLines === false && { showGridlines: 0 }),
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

// Excel draws a closed group's plus on the row or column beside it, on the side where the sheet has its summaries.
function besideClosed(items: Record<string, Partial<IRowData | IColumnData>>, summaryIsAfter: boolean): Set<string> {
  const isClosed = ([at, item]: [string, Partial<IRowData | IColumnData>]) => {
    if (!item.custom?.collapsed) return false;
    const step = summaryIsAfter ? -1 : 1;
    for (let next = Number(at) + step; outlineLevel(items[next] ?? {}) > outlineLevel(item); next += step) {
      if (items[next].hd) return true;
    }
    return false;
  };
  return new Set(
    Object.entries(items)
      .filter(isClosed)
      .map(([at]) => at),
  );
}

// ExcelJS works the mark out from the levels, and writes neighbours as one column when they differ in it alone.
function setCollapsed(item: ExcelJS.Row | ExcelJS.Column, collapsed: boolean): void {
  Object.defineProperty(item, "collapsed", { value: collapsed });
  if (!("equivalentTo" in item)) return;
  const isAlike = item.equivalentTo.bind(item);
  const equivalentTo = (other: ExcelJS.Column) => other.collapsed === collapsed && isAlike(other);
  Object.defineProperty(item, "equivalentTo", { value: equivalentTo });
}

export function sheetState({ hidden, custom }: Partial<IWorksheetData>): ExcelJS.WorksheetState {
  if (!hidden) return "visible";
  return custom?.veryHidden ? "veryHidden" : "hidden";
}

export function forgetVeryHidden({ custom }: Partial<IWorksheetData>): void {
  delete custom?.veryHidden;
}

export function writeLayout(
  ws: ExcelJS.Worksheet,
  sheet: Partial<IWorksheetData>,
  excelStyleOf: (style: IStyleData) => Partial<ExcelJS.Style>,
): void {
  const { ownRowHeight, summaryBelow = true, summaryRight = true, view }: SheetMarks = sheet.custom ?? {};
  const columns = (sheet.columnData ?? {}) as Record<string, Partial<IColumnData>>;
  const closedColumns = besideClosed(columns, summaryRight);
  for (const [c, columnData] of Object.entries(columns)) {
    const column = ws.getColumn(Number(c) + 1);
    if (columnData.w) column.width = toExcelWidth(columnData.w);
    if (columnData.hd) column.hidden = true;
    if (outlineLevel(columnData)) column.outlineLevel = outlineLevel(columnData);
    // As one object: ExcelJS gives each part that is set by itself to every cell of the column.
    if (columnData.custom?.style) column.style = excelStyleOf(columnData.custom.style as IStyleData);
    setCollapsed(column, closedColumns.has(c));
  }
  const rows = (sheet.rowData ?? {}) as Record<string, Partial<IRowData>>;
  const closedRows = besideClosed(rows, summaryBelow);
  const defaultHeight = sheet.defaultRowHeight ?? UNIVER_ROW_HEIGHT;
  for (const [r, rowData] of Object.entries(rows)) {
    const { h = defaultHeight, ia, hd } = rowData;
    const level = outlineLevel(rowData);
    const isBesideClosed = closedRows.has(r);
    const style = rowData.custom?.style as IStyleData | undefined;
    if (ia !== 0 && !hd && !level && !isBesideClosed && !style) continue;
    const row = ws.getRow(Number(r) + 1);
    const excelJsLeavesItOut = !row.hasValues;
    if (ia === 0 || excelJsLeavesItOut) row.height = h / PIXELS_PER_POINT;
    if (hd) row.hidden = true;
    if (level) row.outlineLevel = level;
    if (style) Object.assign(row, { style: excelStyleOf(style) });
    setCollapsed(row, isBesideClosed);
  }
  ws.properties.outlineLevelRow = levelsOf(Object.values(rows));
  ws.properties.outlineLevelCol = levelsOf(Object.values(columns));
  if (!summaryBelow || !summaryRight) ws.properties.outlineProperties = { summaryBelow, summaryRight };
  if (ownRowHeight) ws.properties.defaultRowHeight = toExcelDefaultHeight(defaultHeight);
  for (const { startRow, startColumn, endRow, endColumn } of sheet.mergeData ?? []) {
    if (startRow === endRow && startColumn === endColumn) continue;
    ws.mergeCellsWithoutStyle(startRow + 1, startColumn + 1, endRow + 1, endColumn + 1);
  }
  const { xSplit = 0, ySplit = 0, startColumn = 0, startRow = 0 } = sheet.freeze ?? {};
  const isFrozen = xSplit > 0 || ySplit > 0;
  const frozen = { state: "frozen", xSplit: xSplit > 0 ? startColumn : 0, ySplit: ySplit > 0 ? startRow : 0 };
  const isPlain = sheet.showGridlines === 0;
  if (isFrozen || isPlain || view) {
    const looks = { ...(isFrozen ? frozen : { state: "normal" }), ...(isPlain && { showGridLines: false }), ...view };
    ws.views = [looks as ExcelJS.WorksheetView];
  }
  const tabColor = hexToArgb(sheet.tabColor);
  if (tabColor) ws.properties.tabColor = { argb: tabColor };
}
