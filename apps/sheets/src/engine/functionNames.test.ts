import { describe, expect, it } from "vitest";
import { ALL_IMPLEMENTED_FUNCTIONS_SET, NEW_EXCEL_FUNCTIONS } from "@univerjs/preset-sheets-core";
import { fromExcelNames, toExcelNames } from "./functionNames";

describe("the names Excel stores with a prefix", () => {
  it("are Univer's own list, CONCAT and AGGREGATE, and no other function Univer computes", () => {
    const renamed = [...ALL_IMPLEMENTED_FUNCTIONS_SET].filter((name) => toExcelNames(`${name}(1)`) !== `${name}(1)`);
    expect(NEW_EXCEL_FUNCTIONS.size).toBe(141);
    expect(renamed.sort()).toEqual([...NEW_EXCEL_FUNCTIONS, "AGGREGATE", "CONCAT"].sort());
  });

  it.each([
    ["XLOOKUP(2,A1:A3,B1:B3)", "_xlfn.XLOOKUP(2,A1:A3,B1:B3)"],
    ["STDEV.S(A1:A3)+1", "_xlfn.STDEV.S(A1:A3)+1"],
    ["FILTER(A1:A3,B1:B3>1)", "_xlfn._xlws.FILTER(A1:A3,B1:B3>1)"],
    ["SUM(SORT(UNIQUE(A1:A3)))", "SUM(_xlfn._xlws.SORT(_xlfn.UNIQUE(A1:A3)))"],
    ["-IFS(A1>1,'SORT(1)'!A1,TRUE,\"DAYS(1)\")", "-_xlfn.IFS(A1>1,'SORT(1)'!A1,TRUE,\"DAYS(1)\")"],
  ])("%s is stored as %s", (shown, stored) => {
    expect(toExcelNames(shown)).toBe(stored);
    expect(fromExcelNames(stored)).toBe(shown);
  });

  it("are written in capitals, as Excel stores them", () => {
    expect(toExcelNames("xlookup(2,A1:A3,B1:B3)")).toBe("_xlfn.XLOOKUP(2,A1:A3,B1:B3)");
  });

  it.each([
    ["quoted text", '"XLOOKUP(1)"&"say ""SORT(1)"""'],
    ["a quoted sheet name", "'SORT(1)'!A1+'Bob''s _xlfn.DAYS(2)'!B2"],
    ["a table's column", "SUM(Loans[DAYS(30)],Loans[[#This Row],[DAYS(30)]],Loans['[DAYS(30)])"],
    ["a function that has no place in the table", "_xlfn.ANCHORARRAY(E1)+_xlfn.SINGLE(A1:A3)"],
    ["a prefix that is not the function's own", "_xlfn.SORT(A1:A3)+_xlfn._xlws.DAYS(A1,A2)"],
    ["a formula with names of its own", "_xlfn.LET(_xlpm.x,2,_xlfn.XLOOKUP(_xlpm.x,A1:A3,B1:B3)+DAYS(A1,A2))"],
    ["a longer name that ends like one", "MYSORT(1)+Tools.SORT(1)+Book!SORT(1)+STDEV(A1:A3)"],
    ["a word without a bracket", "DAYS+SORT!A1"],
  ])("%s stays as it is, both ways", (_what, formula) => {
    expect(toExcelNames(formula)).toBe(formula);
    expect(fromExcelNames(formula)).toBe(formula);
  });

  it("is not put before a name that has it", () => {
    expect(toExcelNames("_xlfn.XLOOKUP(2,A1:A3,B1:B3)")).toBe("_xlfn.XLOOKUP(2,A1:A3,B1:B3)");
  });
});
