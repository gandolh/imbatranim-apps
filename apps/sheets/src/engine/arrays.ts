import type { ICellData, IWorkbookData } from "@univerjs/presets";
import { textRuns } from "./cellText";
import { parseRange, rangeName, type CellRange } from "./extent";

export type Rows<T> = Record<number, Record<number, T>>;
type Units<T> = Record<string, Record<string, Rows<T>>>;
export type SpilledValue = Pick<ICellData, "v" | "t">;

export type Arrays = { arrayFormulaRange: Units<CellRange>; arrayFormulaCellData: Units<SpilledValue> };

export const SET_ARRAYS = "formula.mutation.set-array-formula-data";

const TEXT = 1;
const NUMBER = 2;
const SPILL = "#SPILL!";
export const ERROR = /^#(?:N\/A|DIV\/0!|[A-Z]+[!?])$/;

export function* cellsIn<T>(rows: Rows<T>, { startRow, startColumn, endRow, endColumn }: CellRange) {
  for (let row = startRow; row <= endRow; row++) {
    for (const [key, cell] of Object.entries(rows[row] ?? {})) {
      const column = Number(key);
      if (cell && column >= startColumn && column <= endColumn) yield { row, column, cell };
    }
  }
}

export function formulasOf(cells: Rows<ICellData>) {
  return Object.entries(cells).flatMap(([row, columns]) =>
    Object.entries(columns)
      .filter(([, cell]) => cell?.f)
      .map(([column, cell]) => ({ row: Number(row), column: Number(column), cell })),
  );
}

// A row added above moves the cell and leaves the range in its `ref` as the file had it, so only the size counts.
export function fileRange(row: number, column: number, ref: ICellData["ref"]): CellRange | null {
  const range = ref ? parseRange(ref) : null;
  if (!range) return null;
  const endRow = row + range.endRow - range.startRow;
  return { startRow: row, startColumn: column, endRow, endColumn: column + range.endColumn - range.startColumn };
}

export function hasContent({ v, f, si, p }: ICellData): boolean {
  return (v != null && v !== "") || !!f || !!si || !!p;
}

export function spilledValue({ v, t, p }: ICellData): SpilledValue {
  const value = p
    ? textRuns(p)
        .map((run) => run.text)
        .join("")
    : v;
  return { v: value, t: t ?? (typeof value === "number" ? NUMBER : TEXT) };
}

export function takeSpilledValues(workbook: Partial<IWorkbookData>): Arrays | null {
  const ranges: Record<string, Rows<CellRange>> = {};
  const values: Record<string, Rows<SpilledValue>> = {};
  for (const [id, sheet] of Object.entries(workbook.sheets ?? {})) {
    const cells: Rows<ICellData> = sheet.cellData ?? {};
    for (const { row, column, cell: first } of formulasOf(cells)) {
      const range = fileRange(row, column, first.ref);
      if (!range) continue;
      const spilled = [...cellsIn(cells, range)].filter(
        ({ cell }) => cell !== first && hasContent(cell) && !cell.f && !cell.si,
      );
      if (spilled.length === 0) continue;
      ((ranges[id] ??= {})[row] ??= {})[column] = range;
      const taken = (values[id] ??= {});
      for (const at of [{ row, column, cell: first }, ...spilled]) {
        (taken[at.row] ??= {})[at.column] = spilledValue(at.cell);
      }
      for (const { row: r, column: c, cell } of spilled) {
        const { v: _v, t: _t, p: _p, custom, ...rest } = cell;
        const { error: _error, ...marks } = custom ?? {};
        if (Object.keys(marks).length > 0) Object.assign(rest, { custom: marks });
        if (Object.keys(rest).length > 0) cells[r][c] = rest;
        else delete cells[r][c];
      }
    }
  }
  const { id: unit = "" } = workbook;
  if (Object.keys(ranges).length === 0) return null;
  return { arrayFormulaRange: { [unit]: ranges }, arrayFormulaCellData: { [unit]: values } };
}

function shownValue({ v, t }: SpilledValue): Pick<ICellData, "v" | "t"> {
  return v == null ? { v: 0, t: NUMBER } : { v, t };
}

export function putArrays(snapshot: IWorkbookData, arrays: Arrays | null): void {
  for (const [id, sheet] of Object.entries(snapshot.sheets ?? {})) {
    const cells: Rows<ICellData> = (sheet.cellData ??= {});
    const ranges = arrays?.arrayFormulaRange?.[snapshot.id]?.[id] ?? {};
    const values = arrays?.arrayFormulaCellData?.[snapshot.id]?.[id] ?? {};
    const formulas = formulasOf(cells);
    const arrayOf = new Map<ICellData, ICellData>();

    for (const { row, column, cell: first } of formulas) {
      const range = ranges[row]?.[column];
      if (!range || first.v === SPILL) continue;
      for (const { row: r, column: c, cell: value } of cellsIn(values, range)) {
        const there = cells[r]?.[c];
        if (there === first || (there && hasContent(there))) continue;
        const isError = typeof value.v === "string" && ERROR.test(value.v);
        const cell = { ...there, ...shownValue(value), ...(isError && { custom: { ...there?.custom, error: true } }) };
        (cells[r] ??= {})[c] = cell;
        arrayOf.set(cell, first);
      }
    }

    for (const { row, column, cell: first } of formulas) {
      const spilled = ranges[row]?.[column];
      if (!spilled && !first.ref) continue;
      const failed = typeof first.v === "string" && ERROR.test(first.v);
      const oneCell = { startRow: row, startColumn: column, endRow: row, endColumn: column };
      const range = spilled ?? (failed ? fileRange(row, column, first.ref) : null) ?? oneCell;
      const isFree = [...cellsIn(cells, range)].every(
        ({ cell }) => cell === first || !hasContent(cell) || arrayOf.get(cell) === first,
      );
      // Excel fills the whole range, over anything else that is in it.
      if (isFree && first.v !== SPILL) first.ref = rangeName(range);
      else delete first.ref;
    }
  }
}
