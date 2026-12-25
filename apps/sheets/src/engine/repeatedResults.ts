import type { ICellData, IWorkbookData } from "@univerjs/presets";
import {
  cellsIn,
  ERROR,
  fileRange,
  formulasOf,
  hasContent,
  spilledValue,
  type Arrays,
  type Rows,
  type SpilledValue,
} from "./arrays";
import { rangeName, type CellRange } from "./extent";

const CELL = String.raw`\$?[A-Z]{1,3}\$?\d+`;
const COLUMNS = String.raw`\$?[A-Z]{1,3}:\$?[A-Z]{1,3}`;
const ROWS = String.raw`\$?\d+:\$?\d+`;
const SHEET = String.raw`(?:'(?:[^']|'')+'|[\p{L}_][\p{L}\p{N}_.]*)!`;
const TEXT_OR_REFERENCE = new RegExp(
  String.raw`"(?:[^"]|"")*"|(?<![\p{L}\p{N}_.])(?:${SHEET})?(?:${CELL}(?::${CELL})?|${COLUMNS}|${ROWS})(?![\p{L}\p{N}_.(])`,
  "giu",
);

// Where a formula points moves with the rows and with a sheet's name. The rest of it changes only when somebody types.
function nameOf({ f, ref }: ICellData): string {
  return `${ref} ${String(f).replace(TEXT_OR_REFERENCE, (match) => (match.startsWith('"') ? match : "#"))}`;
}

export function fixedArrays(workbook: Partial<IWorkbookData>): string[] {
  return Object.values(workbook.sheets ?? {})
    .flatMap((sheet) => formulasOf(sheet.cellData ?? {}))
    .filter(({ cell }) => cell.ref?.includes(":") && !cell.custom?.spills)
    .map(({ cell }) => nameOf(cell));
}

export type RepeatedResult = { unitId: string; sheetId: string; range: CellRange; result: SpilledValue };

export type RepeatedResults = {
  arrays: Arrays | null;
  repeated: RepeatedResult[];
  // The cells whose value isn't what it was, for the formulas that read them.
  changed: RepeatedResult[];
};

function except(some: RepeatedResult[], others: RepeatedResult[]): RepeatedResult[] {
  const known = new Set(others.map((one) => JSON.stringify(one)));
  return some.filter((one) => !known.has(JSON.stringify(one)));
}

const contains = (range: CellRange, row: number, column: number) =>
  row >= range.startRow && row <= range.endRow && column >= range.startColumn && column <= range.endColumn;

const overlap = (a: CellRange, b: CellRange) =>
  a.startRow <= b.endRow && b.startRow <= a.endRow && a.startColumn <= b.endColumn && b.startColumn <= a.endColumn;

const sizeOf = (range: CellRange) => (range.endRow - range.startRow + 1) * (range.endColumn - range.startColumn + 1);

function holdsOnly(values: Rows<SpilledValue>, range: CellRange, { v, t }: SpilledValue): boolean {
  return [...cellsIn(values, range)].every(({ cell }) => cell.v === v && cell.t === t);
}

function singleResultsIn(
  cells: Rows<ICellData>,
  ranges: Rows<CellRange>,
  values: Rows<SpilledValue>,
  fixed: ReadonlySet<string>,
) {
  const formulas = formulasOf(cells);
  const arrays = formulas.flatMap(({ row, column, cell }) => {
    const range = ranges[row]?.[column];
    return range ? [{ cell, range }] : [];
  });
  return formulas.flatMap(({ row, column, cell: first }) => {
    const range = fileRange(row, column, first.ref);
    if (!range || sizeOf(range) === 1 || first.custom?.spills || !fixed.has(nameOf(first))) return [];
    const result = spilledValue(first);
    if (result.v == null || (typeof result.v === "string" && ERROR.test(result.v))) return [];
    const known = ranges[row]?.[column];
    if (known && (rangeName(known) !== rangeName(range) || !holdsOnly(values, range, result))) return [];
    if ([...cellsIn(cells, range)].some(({ cell }) => cell !== first && hasContent(cell))) return [];
    if (arrays.some((other) => other.cell !== first && overlap(other.range, range))) return [];
    return [{ range, result, isShown: !!known && [...cellsIn(values, range)].length === sizeOf(range) }];
  });
}

function takeOut(ranges: Rows<CellRange>, values: Rows<SpilledValue>, { range, result }: RepeatedResult): void {
  const { startRow, startColumn } = range;
  const known = ranges[startRow]?.[startColumn];
  if (!known || rangeName(known) !== rangeName(range) || !holdsOnly(values, range, result)) return;
  delete ranges[startRow][startColumn];
  const others = Object.values(ranges).flatMap((row) => Object.values(row));
  for (const { row, column } of [...cellsIn(values, range)]) {
    if (!others.some((other) => contains(other, row, column))) delete values[row][column];
  }
}

function putIn(ranges: Rows<CellRange>, values: Rows<SpilledValue>, { range, result }: RepeatedResult): void {
  (ranges[range.startRow] ??= {})[range.startColumn] = range;
  for (let row = range.startRow; row <= range.endRow; row++) {
    const cells = (values[row] ??= {});
    for (let column = range.startColumn; column <= range.endColumn; column++) cells[column] = { ...result };
  }
}

function copyRows<T>(rows: Rows<T> | undefined): Rows<T> {
  return Object.fromEntries(Object.entries(rows ?? {}).map(([row, cells]) => [row, { ...cells }]));
}

// Excel fills a fixed range with an array's result when it has only one. Univer has it in the first cell alone.
export function repeatSingleResults(
  workbook: Partial<IWorkbookData>,
  arrays: Arrays | null,
  fixed: readonly string[],
  before: RepeatedResult[],
): RepeatedResults {
  const { id: unitId = "", sheets = {} } = workbook;
  const names = new Set(fixed);
  const ranges = arrays?.arrayFormulaRange?.[unitId] ?? {};
  const values = arrays?.arrayFormulaCellData?.[unitId] ?? {};
  const all = Object.entries(names.size > 0 ? sheets : {}).flatMap(([sheetId, { cellData }]) =>
    singleResultsIn(cellData ?? {}, ranges[sheetId] ?? {}, values[sheetId] ?? {}, names).map(({ isShown, ...one }) => ({
      isShown,
      one: { unitId, sheetId, ...one },
    })),
  );
  const repeated = all.map(({ one }) => one);
  const added = all.filter(({ isShown }) => !isShown).map(({ one }) => one);
  const gone = except(before, repeated);
  const changed = [...gone, ...except(added, before)];
  if (added.length === 0 && gone.length === 0) return { arrays, repeated, changed };

  const newRanges = { ...ranges };
  const newValues = { ...values };
  for (const sheetId of new Set([...gone, ...added].map((one) => one.sheetId))) {
    newRanges[sheetId] = copyRows(ranges[sheetId]);
    newValues[sheetId] = copyRows(values[sheetId]);
  }
  for (const one of gone) takeOut(newRanges[one.sheetId], newValues[one.sheetId], one);
  for (const one of added) putIn(newRanges[one.sheetId], newValues[one.sheetId], one);
  return {
    arrays: {
      arrayFormulaRange: { ...arrays?.arrayFormulaRange, [unitId]: newRanges },
      arrayFormulaCellData: { ...arrays?.arrayFormulaCellData, [unitId]: newValues },
    },
    repeated,
    changed,
  };
}
