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
