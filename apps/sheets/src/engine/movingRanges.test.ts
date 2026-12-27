import { describe, expect, it } from "vitest";
import type { IWorksheetData } from "@univerjs/presets";
import { absoluteName, movedRanges, placeRanges, readRange, type MovingRange } from "./movingRanges";

type Sheet = Partial<IWorksheetData>;
type Lines = Record<string, { custom?: object }>;

const sheetOf = (rowCount = 1000): Sheet => ({ rowCount, columnCount: 20, rowData: {}, columnData: {} });

// Moves the lines as Univer does: with everything that sits on them.
function shifted(lines: Lines, move: (at: number) => number | undefined): Lines {
  return Object.fromEntries(
    Object.entries(lines).flatMap(([at, line]) => {
      const to = move(Number(at));
      return to === undefined ? [] : [[to, line]];
    }),
  );
}
const addRow = (sheet: Sheet, above: number, count = 1): Sheet => ({
  ...sheet,
  rowData: shifted(sheet.rowData as Lines, (r) => (r >= above - 1 ? r + count : r)),
});
const deleteRow = (sheet: Sheet, row: number): Sheet => ({
  ...sheet,
  rowData: shifted(sheet.rowData as Lines, (r) => (r === row - 1 ? undefined : r > row - 1 ? r - 1 : r)),
});
const addColumn = (sheet: Sheet, before: number): Sheet => ({
  ...sheet,
  columnData: shifted(sheet.columnData as Lines, (c) => (c >= before - 1 ? c + 1 : c)),
});

const read = (names: string): MovingRange[] => names.split(",").flatMap((name) => readRange(name) ?? []);
const place = (names: string, sheet = sheetOf()) => ({ sheet, ranges: placeRanges(sheet, "area", read(names)) });
const nameAll = (ranges: MovingRange[]) => ranges.map(absoluteName).join(",");

describe("a range by its name", () => {
  it.each([
    ["$A$1:$C$10", "$A$1:$C$10"],
    ["A1:$C10", "$A$1:$C$10"],
    ["$AB$7", "$AB$7"],
    ["$A:$C", "$A:$C"],
    ["$1:$2", "$1:$2"],
    ["$A$1:$XFD$1048576", "$A$1:$XFD$1048576"],
  ])("%s is %s", (name, absolute) => {
    expect(nameAll(read(name))).toBe(absolute);
  });

  it.each(["C10:A1", "A0", "XFE1", "OFFSET(A1,0,0)", "Rows", "#REF!", ""])("%j is none", (name) => {
    expect(readRange(name)).toBeUndefined();
  });
});

describe("a range on a sheet whose rows and columns move", () => {
  it.each<[string, string, (sheet: Sheet) => Sheet, string]>([
    ["a row added at the top", "$A$3:$C$10", (s) => addRow(s, 1), "$A$4:$C$11"],
    ["a row added inside", "$A$3:$C$10", (s) => addRow(s, 5), "$A$3:$C$11"],
    ["a row added above its first", "$A$3:$C$10", (s) => addRow(s, 3), "$A$4:$C$11"],
    ["a row added right under its last", "$A$3:$C$10", (s) => addRow(s, 11), "$A$3:$C$10"],
    ["a row deleted inside", "$A$3:$C$10", (s) => deleteRow(s, 5), "$A$3:$C$9"],
    ["its last row deleted", "$A$3:$C$10", (s) => deleteRow(s, 10), "$A$3:$C$10"],
    ["its first row deleted", "$A$3:$C$10", (s) => deleteRow(s, 3), "$A$2:$C$9"],
    ["the sheet's first row deleted, which is its own", "$A$1:$C$5", (s) => deleteRow(s, 1), "$A$1:$C$4"],
    ["five rows added inside and the last deleted", "$A$3:$C$10", (s) => deleteRow(addRow(s, 5, 5), 15), "$A$3:$C$14"],
    ["five rows added inside and the first deleted", "$A$3:$C$10", (s) => deleteRow(addRow(s, 5, 5), 3), "$A$3:$C$14"],
    ["both its ends deleted", "$A$3:$C$10", (s) => deleteRow(deleteRow(s, 10), 3), ""],
    ["its only row deleted", "$4:$4", (s) => deleteRow(s, 4), ""],
    ["an end past the shown rows", "$A$1:$C$5000", (s) => addRow(s, 1), "$A$2:$C$5000"],
    ["both ends past the shown rows", "$A$4000:$C$5000", (s) => addRow(s, 1), "$A$4000:$C$5000"],
    ["a column added before it", "$B$2:$C$3", (s) => addColumn(s, 1), "$C$2:$D$3"],
    ["whole columns, with a row and a column added", "$A:$C", (s) => addColumn(addRow(s, 1), 2), "$A:$D"],
    ["whole rows, with a row and a column added", "$1:$2", (s) => addColumn(addRow(s, 1), 1), "$2:$3"],
    ["several, two of them on one row", "$A$1:$B$4,$D$4:$E$9,$4:$4", (s) => addRow(s, 2), "$A$1:$B$5,$D$5:$E$10,$5:$5"],
    ["nothing", "$A$3:$C$10,$T$1000", (s) => s, "$A$3:$C$10,$T$1000"],
  ])("%s: %s", (_what, names, change, expected) => {
    const { sheet, ranges } = place(names);
    expect(nameAll(movedRanges(change(sheet), "area", ranges))).toBe(expected);
  });

  it("keeps apart from another list on the same rows, and from what else the row has", () => {
    const sheet: Sheet = { ...sheetOf(), rowData: { 0: { h: 30, custom: { outlineLevel: 1 } } } };
    const area = placeRanges(sheet, "area", read("$A$1:$B$2"));
    const titles = placeRanges(sheet, "titles", read("$1:$1"));
    expect(sheet.rowData?.[0]).toMatchObject({ h: 30, custom: { outlineLevel: 1 } });
    const moved = deleteRow(addRow(sheet, 1), 3);
    expect(nameAll(movedRanges(moved, "area", area))).toBe("$A$2:$B$3");
    expect(nameAll(movedRanges(moved, "titles", titles))).toBe("$2:$2");
  });
});
