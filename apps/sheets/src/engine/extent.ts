export const DEFAULT_ROWS = 1000;
export const DEFAULT_COLUMNS = 20;
const EXCEL_ROWS = 1_048_576;
const EXCEL_COLUMNS = 16_384;

const STRING_LITERAL = /"(?:[^"]|"")*"/g;

const REFERENCE =
  /(?<![\p{L}\p{N}_.$'!:])(?:('(?:[^']|'')+'|[\p{L}_][\p{L}\p{N}_.]*)!)?\$?([A-Za-z]{1,3})\$?(\d+)(:\$?[A-Za-z]{1,3}\$?\d+)?(?![\p{L}\p{N}_.(!:])/gu;

export type ReferencedCell = { sheet?: string; row: number; column: number };

function columnIndex(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

export type CellRange = { startRow: number; startColumn: number; endRow: number; endColumn: number };

const RANGE = /^\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?$/;

export function parseRange(name: string): CellRange | null {
  const [, left, top, right = left, bottom = top] = RANGE.exec(name) ?? [];
  if (!left) return null;
  const range = {
    startRow: Number(top) - 1,
    startColumn: columnIndex(left),
    endRow: Number(bottom) - 1,
    endColumn: columnIndex(right),
  };
  const isInGrid = range.startRow >= 0 && range.endRow < EXCEL_ROWS && range.endColumn < EXCEL_COLUMNS;
  return isInGrid && range.startRow <= range.endRow && range.startColumn <= range.endColumn ? range : null;
}

function columnName(index: number): string {
  const rest = Math.floor(index / 26);
  return (rest > 0 ? columnName(rest - 1) : "") + String.fromCharCode(65 + (index % 26));
}

export function rangeName({ startRow, startColumn, endRow, endColumn }: CellRange): string {
  const first = `${columnName(startColumn)}${startRow + 1}`;
  const last = `${columnName(endColumn)}${endRow + 1}`;
  return first === last ? first : `${first}:${last}`;
}

export function referencedCells(formula: string): ReferencedCell[] {
  const out: ReferencedCell[] = [];
  const text = formula.replace(STRING_LITERAL, '""');
  for (const m of text.matchAll(REFERENCE)) {
    const [, sheet, letters, digits, rangeEnd] = m;
    if (rangeEnd) continue;
    const row = Number(digits) - 1;
    const column = columnIndex(letters);
    if (row < 0 || row >= EXCEL_ROWS || column >= EXCEL_COLUMNS) continue;
    const name = sheet?.startsWith("'") ? sheet.slice(1, -1).replace(/''/g, "'") : sheet;
    out.push(name === undefined ? { row, column } : { sheet: name, row, column });
  }
  return out;
}

export function sheetSize(lastRow: number, lastColumn: number): { rowCount: number; columnCount: number } {
  return {
    rowCount: Math.max(lastRow + 1, DEFAULT_ROWS),
    columnCount: Math.max(lastColumn + 1, DEFAULT_COLUMNS),
  };
}

export class SheetExtents {
  private readonly far = new Map<string, { row: number; column: number }>();

  include(sheet: string, row: number, column: number): void {
    const key = sheet.toLowerCase();
    const f = this.far.get(key);
    if (!f) this.far.set(key, { row, column });
    else {
      if (row > f.row) f.row = row;
      if (column > f.column) f.column = column;
    }
  }

  includeReferences(sheet: string, formula: string): void {
    for (const c of referencedCells(formula)) this.include(c.sheet ?? sheet, c.row, c.column);
  }

  size(sheet: string): { rowCount: number; columnCount: number } {
    const f = this.far.get(sheet.toLowerCase());
    return sheetSize(f?.row ?? 0, f?.column ?? 0);
  }
}
