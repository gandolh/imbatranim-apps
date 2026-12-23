import { describe, expect, it } from "vitest";
import { LexerTreeBuilder } from "@univerjs/preset-sheets-core";
import type { ICellData, IWorkbookData } from "@univerjs/presets";
import { expandSharedFormulas, LostFormulaError } from "./sharedFormulas";

const lexer = new LexerTreeBuilder();
const move = (formula: string, columns: number, rows: number) => lexer.moveFormulaRefOffset(formula, columns, rows);

type Cells = Record<number, Record<number, ICellData>>;
const workbook = (...sheets: { name: string; cellData: Cells }[]): IWorkbookData =>
  ({
    id: "w",
    name: "w",
    sheetOrder: sheets.map((_, i) => `s${i}`),
    sheets: Object.fromEntries(sheets.map((sheet, i) => [`s${i}`, { id: `s${i}`, ...sheet }])),
  }) as unknown as IWorkbookData;

function formulasOf(wb: IWorkbookData, sheet = "s0"): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [r, row] of Object.entries(wb.sheets[sheet].cellData ?? {})) {
    for (const [c, cell] of Object.entries(row as Record<string, ICellData>)) out[`${r},${c}`] = cell.f;
  }
  return out;
}

describe("expandSharedFormulas", () => {
  it("gives each cell of a fill down its own formula, keeping an absolute reference", () => {
    const wb = workbook({
      name: "Budget",
      cellData: {
        1: { 3: { f: "=B2*C2", si: "a", v: 60 }, 4: { f: "=B2*$C$1", si: "b", v: 40 } },
        2: { 3: { si: "a", v: 120 }, 4: { si: "b", v: 60 } },
        4: { 3: { si: "a", v: 300 }, 4: { si: "b", v: 100 } },
      },
    });
    expandSharedFormulas(wb, move);
    expect(formulasOf(wb)).toEqual({
      "1,3": "=B2*C2",
      "1,4": "=B2*$C$1",
      "2,3": "=B3*C3",
      "2,4": "=B3*$C$1",
      "4,3": "=B5*C5",
      "4,4": "=B5*$C$1",
    });
    expect(wb.sheets.s0.cellData?.[4]?.[3]?.v).toBe(300);
  });

  it("counts columns for a fill to the right, and both ways from a first cell in the middle", () => {
    const wb = workbook({
      name: "Wide",
      cellData: { 0: { 0: { si: "a" }, 1: { f: "=SUM(B$2:B4)", si: "a" }, 3: { si: "a" } }, 2: { 1: { si: "a" } } },
    });
    expandSharedFormulas(wb, move);
    expect(formulasOf(wb)).toEqual({
      "0,0": "=SUM(A$2:A4)",
      "0,1": "=SUM(B$2:B4)",
      "0,3": "=SUM(D$2:D4)",
      "2,1": "=SUM(B$2:B6)",
    });
  });

  it("finds the first cell on the same sheet, never on another one with the same id", () => {
    const wb = workbook(
      { name: "One", cellData: { 0: { 0: { f: "=B1", si: "a" } }, 1: { 0: { si: "a" } } } },
      { name: "Two", cellData: { 0: { 0: { f: "=C1", si: "a" } }, 1: { 0: { si: "a" } } } },
    );
    expandSharedFormulas(wb, move);
    expect(formulasOf(wb, "s0")).toEqual({ "0,0": "=B1", "1,0": "=B2" });
    expect(formulasOf(wb, "s1")).toEqual({ "0,0": "=C1", "1,0": "=C2" });
  });

  it("refuses, naming the cell, when the first cell is gone", () => {
    const wb = workbook({ name: "Budget", cellData: { 2: { 27: { si: "gone", v: 120 } } } });
    expect(() => expandSharedFormulas(wb, move)).toThrow(LostFormulaError);
    expect(() => expandSharedFormulas(wb, move)).toThrow(
      'The formula in AB3 of "Budget" could not be read, so the spreadsheet was not saved. Type it again and save.',
    );
  });

  it("leaves a sheet without shared formulas as it is", () => {
    const cellData = { 0: { 0: { v: 1 }, 1: { f: "=A1", v: 1 }, 2: { v: "=text", t: 4 } } };
    const wb = workbook({ name: "Plain", cellData: structuredClone(cellData) });
    expandSharedFormulas(wb, move);
    expect(wb.sheets.s0.cellData).toEqual(cellData);
  });
});
