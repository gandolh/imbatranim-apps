import type { IWorksheetData } from "@univerjs/presets";
import { parseRange, rangeName } from "./extent";

// The first and the last row or column of a range, and how many of them the sheet was shown with.
type Span = { first: number; last: number; shown?: number };
export type MovingRange = { rows?: Span; columns?: Span };

const WHOLE_COLUMNS = /^\$?([A-Z]{1,3}):\$?([A-Z]{1,3})$/;
const WHOLE_ROWS = /^\$?(\d+):\$?(\d+)$/;

export function readRange(name: string): MovingRange | undefined {
  const isRows = WHOLE_ROWS.test(name);
  const isColumns = WHOLE_COLUMNS.test(name);
  const range = parseRange(
    name.replace(WHOLE_ROWS, "A$1:A$2").replace(WHOLE_COLUMNS, (_all, from, to) => `${from}1:${to}1`),
  );
  if (!range) return undefined;
  return {
    ...(!isColumns && { rows: { first: range.startRow, last: range.endRow } }),
    ...(!isRows && { columns: { first: range.startColumn, last: range.endColumn } }),
  };
}

export function relativeName({ rows, columns }: MovingRange): string {
  const { first: startRow, last: endRow } = rows ?? { first: 0, last: 0 };
  const { first: startColumn, last: endColumn } = columns ?? { first: 0, last: 0 };
  const name = rangeName({ startRow, startColumn, endRow, endColumn });
  if (rows && columns) return name;
  const [first, last = first] = name.replace(rows ? /[A-Z]+/g : /\d+/g, "").split(":");
  return `${first}:${last}`;
}

export function absoluteName(range: MovingRange): string {
  return relativeName(range).replace(/[A-Z]+|\d+/g, (part) => `$${part}`);
}

type Lines = Record<number, { custom?: Record<string, unknown> | null }>;
type Place = "before" | "first" | "last" | "after";

function mark(lines: Lines, at: number, end: string): void {
  const line = (lines[at] ??= {});
  const ends = (line.custom?.ends ?? []) as string[];
  line.custom = { ...line.custom, ends: [...ends, end] };
}

// Univer moves a row's or column's `custom` field along with it, so the ends of a range sit there. Those beside them
// count when an end is deleted.
function placeSpan(lines: Lines, { first, last }: Span, shown: number, key: string): Span {
  const places: [Place, number][] = [
    ["before", first - 1],
    ["first", first],
    ["last", last],
    ["after", last + 1],
  ];
  for (const [place, at] of places) if (at >= 0 && at < shown) mark(lines, at, `${key}.${place}`);
  return { first, last, shown };
}

function linesOf(sheet: Partial<IWorksheetData>): { rows: Lines; columns: Lines } {
  return { rows: (sheet.rowData ??= {}) as Lines, columns: (sheet.columnData ??= {}) as Lines };
}

export function placeRanges(sheet: Partial<IWorksheetData>, list: string, ranges: MovingRange[]): MovingRange[] {
  const lines = linesOf(sheet);
  const { rowCount = 0, columnCount = 0 } = sheet;
  return ranges.map(({ rows, columns }, i) => ({
    ...(rows && { rows: placeSpan(lines.rows, rows, rowCount, `${list}.${i}`) }),
    ...(columns && { columns: placeSpan(lines.columns, columns, columnCount, `${list}.${i}`) }),
  }));
}

function endsOn(lines: Lines): Map<string, number> {
  const ends = new Map<string, number>();
  for (const [at, line] of Object.entries(lines)) {
    for (const end of (line.custom?.ends ?? []) as string[]) ends.set(end, Number(at));
  }
  return ends;
}

// With one end deleted a range keeps its length from the other, and reaches at least to the row that was beside the end.
// An end past the shown rows had none to sit on, and is the number it was.
function movedSpan({ first, last, shown = 0 }: Span, ends: Map<string, number>, key: string): Span | undefined {
  const at = (place: Place) => ends.get(`${key}.${place}`);
  const start = first < shown ? at("first") : first;
  const end = last < shown ? at("last") : last;
  if (start === undefined && end === undefined) return undefined;
  const length = last - first;
  const from = start ?? Math.max(0, Math.min((end ?? 0) - length, (at("before") ?? Infinity) + 1));
  const to = end ?? Math.max(from + length, (at("after") ?? 0) - 1);
  return { first: Math.min(from, to), last: Math.max(from, to) };
}

export function movedRanges(sheet: Partial<IWorksheetData>, list: string, ranges: MovingRange[]): MovingRange[] {
  const lines = linesOf(sheet);
  const ends = { rows: endsOn(lines.rows), columns: endsOn(lines.columns) };
  return ranges.flatMap((range, i) => {
    const rows = range.rows && movedSpan(range.rows, ends.rows, `${list}.${i}`);
    const columns = range.columns && movedSpan(range.columns, ends.columns, `${list}.${i}`);
    const isGone = (range.rows && !rows) || (range.columns && !columns);
    return isGone ? [] : [{ ...(rows && { rows }), ...(columns && { columns }) }];
  });
}
