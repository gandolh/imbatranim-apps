import { describe, expect, it } from "vitest";
import type { ICellData, IWorkbookData } from "@univerjs/presets";
import type { Arrays } from "./arrays";
import { fixedArrays, repeatSingleResults, type RepeatedResult } from "./repeatedResults";

type Cells = Record<number, Record<number, ICellData>>;

const workbook = (cellData: Cells): Partial<IWorkbookData> => ({
  id: "wb",
  sheetOrder: ["s"],
  sheets: { s: { id: "s", name: "S", cellData } },
});
const range = (startRow: number, startColumn: number, endRow: number, endColumn: number) => ({
  startRow,
  startColumn,
  endRow,
  endColumn,
});
const number = (v: number) => ({ v, t: 2 });
const arraysOf = (ranges: object, values: object) =>
  ({ arrayFormulaRange: { wb: { s: ranges } }, arrayFormulaCellData: { wb: { s: values } } }) as Arrays;
const one = (at: RepeatedResult["range"], v: number): RepeatedResult => ({
  unitId: "wb",
  sheetId: "s",
  range: at,
  result: number(v),
});

const repeat = (...[book, arrays, fixed, before = []]: Partial<Parameters<typeof repeatSingleResults>>) =>
  repeatSingleResults(book ?? {}, arrays ?? null, fixed ?? [], before);

const SUM = { f: "=SUM(B1:B2)", v: 6, t: 2, ref: "A1:A2" };
const FIXED = fixedArrays(workbook({ 0: { 0: SUM } }));
const COLUMN = range(0, 0, 1, 0);
const FILLED = arraysOf({ 0: { 0: COLUMN } }, { 0: { 0: number(6) }, 1: { 0: number(6) } });

describe("fixedArrays", () => {
  it("has the arrays over several cells that the file doesn't call spilling", () => {
    const cells = (custom?: object): Cells => ({
      0: {
        0: { ...SUM, ...(custom && { custom }) },
        1: { f: "=B1", v: 1 },
        2: { f: "=SUM(B1:B2)", ref: "C1" },
        3: { v: 1 },
      },
    });
    expect(fixedArrays(workbook(cells()))).toHaveLength(1);
    expect(fixedArrays(workbook(cells({ spills: true })))).toEqual([]);
  });

  it.each([
    ["=SUM(A1:A3)", "=SUM(A2:A4)", true],
    ["=SUM($A$1:$A$3)*2", "=SUM($A$2:$A$4)*2", true],
    ["=SUM(A:A)+SUM(1:3)", "=SUM(B:B)+SUM(2:4)", true],
    ["=SUM(Orchard!A1:A3)", "=SUM('My ''big'' orchard'!A1:A3)", true],
    ['=LOG10(A1)&"A1"', '=LOG10(B7)&"A1"', true],
    ["=SUM(A1:A3)", "=MAX(A1:A3)", false],
    ["=SUM(A1:A3)*2", "=SUM(A1:A3)*3", false],
    ['=A1&"A1"', '=A1&"B1"', false],
    ["=LOG10(A1)", "=LOG(A1)", false],
    ["=A1_total+1", "=A2_total+1", false],
  ])("knows %s again as %s: %s", (before, after, isKnown) => {
    const fixed = fixedArrays(workbook({ 0: { 0: { ...SUM, f: before } } }));
    const { repeated } = repeat(workbook({ 0: { 0: { ...SUM, f: after } } }), null, fixed);
    expect(repeated).toHaveLength(isKnown ? 1 : 0);
  });
});

describe("repeatSingleResults", () => {
  const cells = (more: Cells = {}): Cells => ({ 0: { 0: SUM, ...more[0] }, 1: { ...more[1] } });

  it("fills the range, beside the arrays there are, and changes nothing it was given", () => {
    const theirs = () => arraysOf({ 0: { 4: range(0, 4, 1, 4) } }, { 0: { 4: number(1) }, 1: { 4: number(2) } });
    const given = theirs();
    const next = repeat(workbook(cells({ 0: { 4: { f: "=SEQUENCE(2)", v: 1 } } })), given, FIXED);
    expect(next.arrays).toEqual(
      arraysOf(
        { 0: { 0: COLUMN, 4: range(0, 4, 1, 4) } },
        { 0: { 0: number(6), 4: number(1) }, 1: { 0: number(6), 4: number(2) } },
      ),
    );
    expect(next.repeated).toEqual([one(COLUMN, 6)]);
    expect(next.changed).toEqual([one(COLUMN, 6)]);
    expect(given).toEqual(theirs());
  });

  it("fills none that the file calls spilling, though another sheet has the same formula as a fixed one", () => {
    const book = (custom?: object) =>
      ({
        id: "wb",
        sheets: {
          s: { cellData: cells() },
          other: { cellData: { 0: { 0: { ...SUM, ...(custom && { custom }) } } } },
        },
      }) as unknown as IWorkbookData;
    const on = (custom?: object) => repeat(book(custom), null, FIXED).repeated.map((it) => it.sheetId);
    expect(on()).toEqual(["s", "other"]);
    expect(on({ spills: true })).toEqual(["s"]);
  });

  it("has nothing to do when the range is filled, and fills a cell that was emptied", () => {
    const next = repeat(workbook(cells()), FILLED, FIXED);
    expect(next.arrays).toBe(FILLED);
    expect(next.changed).toEqual([]);
    const holed = arraysOf({ 0: { 0: COLUMN } }, { 0: { 0: number(6) }, 1: {} });
    expect(repeat(workbook(cells()), holed, FIXED).arrays).toEqual(FILLED);
  });

  it("calls a result that is put back unchanged no change, so that nothing is computed again for it", () => {
    const next = repeat(workbook(cells()), null, FIXED, [one(COLUMN, 6)]);
    expect(next.arrays).toEqual(FILLED);
    expect(next.changed).toEqual([]);
  });

  it("leaves several results alone, in the whole range or in a part of it", () => {
    const several = arraysOf({ 0: { 0: COLUMN } }, { 0: { 0: number(6) }, 1: { 0: number(7) } });
    const next = repeat(workbook(cells()), several, FIXED, [one(COLUMN, 5)]);
    expect(next.arrays).toEqual(several);
    expect(next.repeated).toEqual([]);
    const long = { ...SUM, ref: "A1:A3" };
    const fixed = fixedArrays(workbook({ 0: { 0: long } }));
    expect(repeat(workbook({ 0: { 0: long } }), FILLED, fixed).arrays).toBe(FILLED);
  });

  it.each([
    ["a number", { 1: { 0: number(7) } }],
    ["a formula", { 1: { 0: { f: "=1+1" } } }],
  ])("takes the results out again when %s is in the range, and says which cells changed", (_what, more) => {
    const next = repeat(workbook(cells(more)), FILLED, FIXED, [one(COLUMN, 6)]);
    expect(next.arrays).toEqual(arraysOf({ 0: {} }, { 0: {}, 1: {} }));
    expect(next.repeated).toEqual([]);
    expect(next.changed).toEqual([one(COLUMN, 6)]);
  });

  it("moves them with their formula, and leaves the cells that another array has", () => {
    const given = arraysOf(
      { 0: { 0: COLUMN }, 1: { 0: range(1, 0, 1, 1) } },
      { 0: { 0: number(6) }, 1: { 0: number(6), 1: number(6) } },
    );
    const moved = workbook({ 1: { 0: { f: "=SEQUENCE(1,2)", v: 6, t: 2 } }, 4: { 2: SUM } });
    const next = repeat(moved, given, FIXED, [one(COLUMN, 6)]);
    expect(next.arrays).toEqual(
      arraysOf(
        { 0: {}, 1: { 0: range(1, 0, 1, 1) }, 4: { 2: range(4, 2, 5, 2) } },
        { 0: {}, 1: { 0: number(6), 1: number(6) }, 4: { 2: number(6) }, 5: { 2: number(6) } },
      ),
    );
  });

  it("fills no range that another array's results are in", () => {
    const given = arraysOf({ 1: { 0: range(1, 0, 1, 1) } }, { 1: { 0: number(1), 1: number(2) } });
    const next = repeat(workbook(cells({ 1: { 0: { f: "=SEQUENCE(1,2)", v: 1 } } })), given, FIXED);
    expect(next.arrays).toBe(given);
    const beside = arraysOf({ 1: { 0: range(1, 0, 1, 1) } }, { 1: { 0: number(1), 1: number(2) } });
    const right = { ...SUM, ref: "B1:B2" };
    const fixed = fixedArrays(workbook({ 0: { 1: right } }));
    const below = workbook({ 0: { 1: right }, 1: { 0: { f: "=SEQUENCE(1,2)", v: 1 } } });
    expect(repeat(below, beside, fixed).arrays).toBe(beside);
  });

  it.each([
    ["an error", { v: "#DIV/0!", t: 1 }],
    ["no result yet", { v: null }],
  ])("doesn't repeat %s", (_what, result) => {
    expect(repeat(workbook({ 0: { 0: { ...SUM, ...result } } }), null, FIXED).repeated).toEqual([]);
  });
});
