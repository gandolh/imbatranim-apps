import { describe, expect, it } from "vitest";
import type { IWorkbookData, ICellData, ITextRun } from "@univerjs/presets";
import { csvToUniver, parseCsv, univerToCsv } from "./csv";

const cellsOf = (wb: Partial<IWorkbookData>) => {
  const id = wb.sheetOrder?.[0];
  const sheet = id ? wb.sheets?.[id] : undefined;
  return (sheet?.cellData ?? {}) as Record<number, Record<number, ICellData>>;
};

describe("parseCsv", () => {
  it("reads plain rows", () => {
    expect(parseCsv("a,b\n1,2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("treats a trailing newline as a terminator, not an empty row", () => {
    expect(parseCsv("a,b\n")).toEqual([["a", "b"]]);
    expect(parseCsv("a,b")).toEqual([["a", "b"]]);
  });

  it("handles CRLF", () => {
    expect(parseCsv("a,b\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("keeps commas and newlines inside quoted fields", () => {
    expect(parseCsv('"Smith, John","line1\nline2",3')).toEqual([["Smith, John", "line1\nline2", "3"]]);
  });

  it("unescapes a doubled quote", () => {
    expect(parseCsv('"say ""hi""",x')).toEqual([['say "hi"', "x"]]);
  });

  it("keeps empty fields, including trailing ones", () => {
    expect(parseCsv("a,,c,\n")).toEqual([["a", "", "c", ""]]);
  });

  it("strips a UTF-8 BOM so it does not become part of the first header", () => {
    expect(parseCsv("\ufeffRegion,Q1\n")).toEqual([["Region", "Q1"]]);
  });

  it("does not lose a lone-CR line ending", () => {
    expect(parseCsv("a,b\r1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("csvToUniver", () => {
  it("coerces whole-field numbers and leaves everything else as text", () => {
    const cells = cellsOf(csvToUniver("12,3.5,-7,1e3,x,12 ,007a\n"));
    expect(cells[0][0].v).toBe(12);
    expect(cells[0][1].v).toBe(3.5);
    expect(cells[0][2].v).toBe(-7);
    expect(cells[0][3].v).toBe(1000);
    expect(cells[0][4].v).toBe("x");
    expect(cells[0][5].v).toBe("12 ");
    expect(cells[0][6].v).toBe("007a");
  });

  it("keeps a leading-zero string as text", () => {
    expect(cellsOf(csvToUniver("01234\n"))[0][0].v).toBe("01234");
    expect(cellsOf(csvToUniver("-007\n"))[0][0].v).toBe("-007");
    expect(cellsOf(csvToUniver("0\n"))[0][0].v).toBe(0);
    expect(cellsOf(csvToUniver("0.5\n"))[0][0].v).toBe(0.5);
  });

  it("keeps a number longer than a double can hold as text", () => {
    expect(cellsOf(csvToUniver("1234567890123456789\n"))[0][0].v).toBe("1234567890123456789");
    expect(cellsOf(csvToUniver("123456789012345\n"))[0][0].v).toBe(123456789012345);
  });

  it("never turns a field into a formula", () => {
    const cells = cellsOf(csvToUniver("=1+1,=SUM(A1:A9)\n"));
    expect(cells[0][0].v).toBe("=1+1");
    expect(cells[0][0].f).toBeUndefined();
    expect(cells[0][1].v).toBe("=SUM(A1:A9)");
  });

  it("skips empty cells rather than storing blanks", () => {
    const cells = cellsOf(csvToUniver("a,,c\n"));
    expect(cells[0][0].v).toBe("a");
    expect(cells[0][1]).toBeUndefined();
    expect(cells[0][2].v).toBe("c");
  });

  it("produces one sheet with the name it was given", () => {
    const wb = csvToUniver("a\n", "data.csv");
    expect(wb.sheetOrder).toEqual(["sheet-1"]);
    expect(wb.sheets?.["sheet-1"]?.name).toBe("data.csv");
  });
});

describe("a CSV field with a line break", () => {
  it("opens as two lines in Univer's own form, and is written as it was", () => {
    const text = 'Ana,"one\ntwo ""x"""\r\n';
    const workbook = csvToUniver(text);
    expect(cellsOf(workbook)?.[0]?.[1]).toEqual({
      p: {
        id: "d",
        documentStyle: {},
        body: {
          dataStream: 'one\rtwo "x"\r\n',
          textRuns: [],
          paragraphs: [{ startIndex: 3 }, { startIndex: 11 }],
        },
      },
    });
    expect(univerToCsv(workbook as IWorkbookData)).toBe(text);
  });
});

describe("a number in a CSV", () => {
  const LINE = "+5,+40712000000,1.50,1e5,1e+5,-5,007,.5,0.12345678901234567890\r\n";
  const opened = () => csvToUniver(LINE) as IWorkbookData;

  it("is a number in its cell, and is written back in its own characters", () => {
    const workbook = opened();
    expect(Object.values(cellsOf(workbook)[0]).map((cell) => cell.v)).toEqual([
      5,
      40712000000,
      1.5,
      100000,
      100000,
      -5,
      "007",
      0.5,
      0.12345678901234568,
    ]);
    expect(univerToCsv(workbook)).toBe(LINE);
  });

  it("is kept with its characters only where they differ from the number", () => {
    const cells = cellsOf(csvToUniver("-5,1.5,+5,007,a\n"));
    expect(Object.values(cells[0])).toEqual([
      { v: -5 },
      { v: 1.5 },
      { v: 5, custom: { written: "+5" } },
      { v: "007" },
      { v: "a" },
    ]);
  });

  it("is written as the new number once it is changed, and the others as they were", () => {
    const workbook = opened();
    cellsOf(workbook)[0][2].v = 2;
    expect(univerToCsv(workbook)).toBe(LINE.replace("1.50", "2"));
  });

  it("is written as today where the cell holds a date, a formula or a truth value by then", () => {
    const workbook = opened();
    const [row] = Object.values(cellsOf(workbook));
    Object.assign(row[0], { s: { n: { pattern: "yyyy-mm-dd" } } });
    Object.assign(row[2], { f: "=3/2" });
    Object.assign(row[7], { v: 1, t: 3, custom: { written: "1.0" } });
    expect(univerToCsv(workbook)).toBe("1900-01-05,+40712000000,1.5,1e5,1e+5,-5,007,TRUE,0.12345678901234567890\r\n");
  });
});

describe("univerToCsv", () => {
  const workbook = (
    cellData: Record<number, Record<number, ICellData>>,
    styles: IWorkbookData["styles"] = {},
  ): IWorkbookData =>
    ({
      id: "w",
      name: "w",
      styles,
      sheetOrder: ["sheet-1"],
      sheets: { "sheet-1": { id: "sheet-1", name: "S", cellData } },
    }) as unknown as IWorkbookData;

  it("writes a rectangular grid, filling gaps", () => {
    expect(univerToCsv(workbook({ 0: { 0: { v: "a" }, 2: { v: "c" } }, 1: { 1: { v: "b" } } }))).toBe(
      "a,,c\r\n,b,\r\n",
    );
  });

  it("quotes only what has to be quoted", () => {
    const csv = univerToCsv(workbook({ 0: { 0: { v: "plain" }, 1: { v: "has,comma" }, 2: { v: 'say "hi"' } } }));
    expect(csv).toBe('plain,"has,comma","say ""hi"""\r\n');
  });

  it("exports a formula cell as its cached value, not its source", () => {
    expect(univerToCsv(workbook({ 0: { 0: { f: "=B1+C1", v: 42 } } }))).toBe("42\r\n");
  });

  it("writes an empty string for a formula with no cached value", () => {
    expect(univerToCsv(workbook({ 0: { 0: { f: "=B1+C1" }, 1: { v: 1 } } }))).toBe(",1\r\n");
  });

  it("writes a date and a time as they are shown, wherever the format is kept", () => {
    const styles = { day: { n: { pattern: "yyyy-mm-dd" } }, hour: { n: { pattern: "hh:mm" } } };
    const cells = { 0: { v: 46359, t: 2, s: "day" }, 1: { v: 0.4375, t: 2, s: "hour" } };
    expect(univerToCsv(workbook({ 0: cells }, styles))).toBe("2026-12-03,10:30\r\n");
    const both = { f: "=NOW()", v: 46359.4375, s: { n: { pattern: "dd/mm/yyyy hh:mm" } } };
    expect(univerToCsv(workbook({ 0: { 0: both } }))).toBe("03/12/2026 10:30\r\n");
  });

  it("writes every other number with all its digits, whatever its format shows", () => {
    const as = (v: number, pattern: string) => ({ v, t: 2, s: { n: { pattern } } });
    const cells = { 0: as(1234.5, "#,##0.00"), 1: as(0.12345, "0.0%"), 2: as(9.876, '"day" 0'), 3: as(7, "bad[") };
    expect(univerToCsv(workbook({ 0: cells }))).toBe("1234.5,0.12345,9.876,7\r\n");
  });

  it("writes text in a date's cell, and a number no date can hold, as they are", () => {
    const s = { n: { pattern: "yyyy-mm-dd" } };
    expect(univerToCsv(workbook({ 0: { 0: { v: "later", s }, 1: { v: 99999999, s } } }))).toBe("later,99999999\r\n");
  });

  it("writes the lines and words of a cell kept as a document, without its styles", () => {
    const p = (dataStream: string, textRuns: ITextRun[] = []) => ({
      id: "d",
      documentStyle: {},
      body: { dataStream, textRuns },
    });
    const cells = { 0: { p: p("two\rlines\r\n") }, 1: { p: p("plain bold\r\n", [{ st: 6, ed: 10, ts: { bl: 1 } }]) } };
    expect(univerToCsv(workbook({ 0: cells }))).toBe('"two\nlines",plain bold\r\n');
    const link = { p: p("see \u001fexample.test\u001e\r\n") };
    const formula = { f: "=1+1", v: 2, p: p("old text\r\n") };
    expect(univerToCsv(workbook({ 0: { 0: link, 1: formula } }))).toBe("see example.test,2\r\n");
  });

  it("writes TRUE and FALSE, in Univer's form of them and in JavaScript's", () => {
    const cells = { 0: { v: 1, t: 3 }, 1: { v: 0, t: 3 }, 2: { v: true }, 3: { v: 1, t: 2 } };
    expect(univerToCsv(workbook({ 0: cells }))).toBe("TRUE,FALSE,TRUE,1\r\n");
  });

  it("returns an empty string for an empty sheet", () => {
    expect(univerToCsv(workbook({}))).toBe("");
  });

  it("round-trips text through parse → build → write", () => {
    const original = 'Region,Q1\r\n"Smith, John",120\r\nAPAC,90\r\n';
    expect(univerToCsv(csvToUniver(original) as IWorkbookData)).toBe(original);
  });
});
