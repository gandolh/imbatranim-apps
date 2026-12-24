import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import type { ICellData, IDocumentData, IStyleData, ITextRun, IWorkbookData } from "@univerjs/presets";
import { parse, serialize } from "./xlsxMapping";

type Cells = Record<number, Record<number, ICellData>>;

const workbook = (cellData: Cells): IWorkbookData =>
  ({
    id: "w",
    name: "w",
    styles: {},
    sheetOrder: ["sheet-1"],
    sheets: { "sheet-1": { id: "sheet-1", name: "S", cellData } },
  }) as unknown as IWorkbookData;

const typed = (dataStream: string, textRuns: ITextRun[] = [], startIndexes: number[] = []): ICellData => ({
  p: {
    id: "__INTERNAL_EDITOR__DOCS_NORMAL",
    documentStyle: {},
    body: { dataStream, textRuns, paragraphs: startIndexes.map((startIndex) => ({ startIndex })) },
  } satisfies IDocumentData,
});

async function savedCell(cell: ICellData): Promise<ExcelJS.Cell> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await serialize(workbook({ 0: { 0: cell } })));
  return wb.worksheets[0].getCell("A1");
}

async function openedCell(fill: (cell: ExcelJS.Cell) => void): Promise<ICellData | undefined> {
  const wb = new ExcelJS.Workbook();
  fill(wb.addWorksheet("S").getCell("A1"));
  const { workbook: opened } = await parse(await wb.xlsx.writeBuffer());
  return opened.sheets?.["sheet-1"]?.cellData?.[0]?.[0];
}

const PLAIN = { name: "Calibri", size: 11 };

describe("a cell Univer keeps as a document", () => {
  it("is saved as its lines, in a cell that wraps and keeps its own alignment", async () => {
    const cell = await savedCell({ ...typed("line one\rline two ș ț ă\r\n", [], [8, 23]), s: { ht: 2 } });
    expect(cell.value).toBe("line one\nline two ș ț ă");
    expect(cell.alignment).toEqual({ horizontal: "center", wrapText: true });
  });

  it("is not wrapped when it has one line", async () => {
    const cell = await savedCell(typed("plain bold\r\n", [{ st: 6, ed: 10, ts: { bl: 1 } }], [10]));
    expect(cell.alignment?.wrapText).toBeUndefined();
  });

  it("keeps one bold word as a run of its own", async () => {
    const cell = await savedCell(typed("plain bold\r\n", [{ st: 6, ed: 10, ts: { bl: 1 } }], [10]));
    expect(cell.value).toEqual({ richText: [{ text: "plain " }, { font: { ...PLAIN, bold: true }, text: "bold" }] });
  });

  it("keeps italic, underline, strikethrough, font, size and colour, and what comes after the last run", async () => {
    const cell = await savedCell(
      typed("abcdefg\r\n", [
        { st: 0, ed: 1, ts: { it: 1 } },
        { st: 1, ed: 2, ts: { ul: { s: 1 } } },
        { st: 2, ed: 3, ts: { st: { s: 1 } } },
        { st: 3, ed: 4, ts: { ff: "Georgia" } },
        { st: 4, ed: 5, ts: { fs: 18 } },
        { st: 5, ed: 6, ts: { cl: { rgb: "rgb(200, 16, 0)" } } },
      ]),
    );
    expect(cell.value).toEqual({
      richText: [
        { font: { ...PLAIN, italic: true }, text: "a" },
        { font: { ...PLAIN, underline: true }, text: "b" },
        { font: { ...PLAIN, strike: true }, text: "c" },
        { font: { ...PLAIN, name: "Georgia" }, text: "d" },
        { font: { ...PLAIN, size: 18 }, text: "e" },
        { font: { ...PLAIN, color: { argb: "FFC81000" } }, text: "f" },
        { text: "g" },
      ],
    });
  });

  it("says that a word is not bold when the cell is: another program would lend it the cell's font", async () => {
    const cell = await savedCell({ ...typed("yes no\r\n", [{ st: 0, ed: 4, ts: { bl: 1 } }]), s: { bl: 1 } });
    expect(cell.value).toEqual({
      richText: [
        { font: { ...PLAIN, bold: true }, text: "yes " },
        { font: PLAIN, text: "no" },
      ],
    });
  });

  it("leaves out the marks Univer puts around a link, and keeps the link's words", async () => {
    const cell = await savedCell(typed("see \u001fexample.test\u001e now\r\n"));
    expect(cell.value).toBe("see example.test now");
  });
});

describe("a truth value", () => {
  it("is saved as one, typed or computed, and not as 1 or 0", async () => {
    expect((await savedCell({ v: 1, t: 3 })).value).toBe(true);
    expect((await savedCell({ v: 0, t: 3 })).value).toBe(false);
    expect((await savedCell({ f: "=1=2", v: 0, t: 3 })).result).toBe(false);
    expect((await savedCell({ f: "=1=1", v: 1, t: 3 })).value).toEqual({ formula: "1=1", result: true });
    expect((await savedCell({ v: 1, t: 2 })).value).toBe(1);
  });

  it("opens in Univer's own form", async () => {
    expect(await openedCell((cell) => (cell.value = true))).toEqual({ v: 1, t: 3 });
    expect(await openedCell((cell) => (cell.value = { formula: "1=2", result: false }))).toEqual({
      f: "=1=2",
      v: 0,
      t: 3,
    });
  });
});

describe("a formula with one of Excel's newer functions", () => {
  it("opens by the name a person types, with its result", async () => {
    const cell = await openedCell((c) => (c.value = { formula: "_xlfn.STDEV.S(B1:B3)", result: 1.5 }));
    expect(cell).toEqual({ f: "=STDEV.S(B1:B3)", v: 1.5 });
  });

  it("is saved by the name Excel looks for, a typed one too", async () => {
    const cell = await savedCell({ f: "=SUM(SORT(B1:B3))+XLOOKUP(1,B1:B3,C1:C3)", v: 7 });
    expect(cell.value).toEqual({ formula: "SUM(_xlfn._xlws.SORT(B1:B3))+_xlfn.XLOOKUP(1,B1:B3,C1:C3)", result: 7 });
  });
});

describe("opening rich text", () => {
  it("keeps the runs and the lines", async () => {
    const cell = await openedCell((c) => {
      c.value = {
        richText: [
          { text: "one\ntwo " },
          { text: "red", font: { bold: true, name: "Georgia", size: 14, color: { argb: "FFCC0000" } } },
          { text: " end" },
        ],
      };
    });
    expect(cell).toEqual({
      p: {
        id: "d",
        documentStyle: {},
        body: {
          dataStream: "one\rtwo red end\r\n",
          textRuns: [{ st: 8, ed: 11, ts: { bl: 1, ff: "Georgia", fs: 14, cl: { rgb: "#CC0000" } } }],
          paragraphs: [{ startIndex: 3 }, { startIndex: 15 }],
        },
      },
    });
  });

  it("gives a run without a font the cell's, since Univer draws a run by itself", async () => {
    const cell = await openedCell((c) => {
      c.font = { italic: true, name: "Georgia", size: 12 };
      c.value = {
        richText: [{ text: "as the cell " }, { text: "bold", font: { bold: true, name: "Georgia", size: 12 } }],
      };
    });
    expect(cell?.p?.body?.textRuns).toEqual([
      { st: 0, ed: 12, ts: { it: 1, ff: "Georgia", fs: 12 } },
      { st: 12, ed: 16, ts: { bl: 1, ff: "Georgia", fs: 12 } },
    ]);
  });

  it("is plain text when no run differs from its cell", async () => {
    const cell = await openedCell((c) => {
      c.value = { richText: [{ text: "just " }, { text: "words", font: { ...PLAIN } }] };
    });
    expect(cell).toEqual({ v: "just words" });
  });
});

describe("opening text with a line break", () => {
  const body = (cell: ICellData | undefined) => cell?.p?.body;

  it("gives Univer its own form of it: with the break in a plain value, the next edit of the cell drops it", async () => {
    const cell = await openedCell((c) => (c.value = "one\ntwo"));
    expect(cell?.v).toBeUndefined();
    expect(body(cell)).toEqual({
      dataStream: "one\rtwo\r\n",
      textRuns: [],
      paragraphs: [{ startIndex: 3 }, { startIndex: 7 }],
    });
  });

  it("draws the lines in the cell's own font, and saves them without a run", async () => {
    const fill = (c: ExcelJS.Cell) => {
      c.value = "one\ntwo";
      c.font = { bold: true, name: "Georgia", size: 12 };
    };
    const cell = await openedCell(fill);
    const bold = { bl: 1, ff: "Georgia", fs: 12 };
    expect(body(cell)?.textRuns).toEqual([{ st: 0, ed: 7, ts: bold }]);
    const saved = await savedCell(cell!);
    expect(saved.value).toBe("one\ntwo");
    expect(saved.font).toMatchObject({ bold: true, name: "Georgia", size: 12 });
  });
});

describe("opening a cell with a link", () => {
  const link = (text: unknown) => (c: ExcelJS.Cell) => {
    c.value = { text, hyperlink: "https://example.test/a" } as ExcelJS.CellValue;
  };

  it("reads what the cell holds as in any other cell", async () => {
    expect(await openedCell(link("the page"))).toEqual({ v: "the page" });
    const rich = await openedCell(link({ richText: [{ text: "the " }, { text: "page", font: { bold: true } }] }));
    expect(rich?.p?.body?.dataStream).toBe("the page\r\n");
    expect(rich?.p?.body?.textRuns).toEqual([{ st: 4, ed: 8, ts: { bl: 1 } }]);
  });
});

describe("a save and a reopening", () => {
  it("gives back a two-line cell and a bold word as they were typed", async () => {
    const { workbook: opened } = await parse(
      await serialize(
        workbook({
          0: { 0: typed("line one\rline two\r\n", [], [8, 17]) },
          1: { 0: typed("plain bold\r\n", [{ st: 6, ed: 10, ts: { bl: 1 } }], [10]) },
        }),
      ),
    );
    const cells = opened.sheets?.["sheet-1"]?.cellData;
    expect(cells?.[0]?.[0]?.s).toEqual({ tb: 3 });
    expect(cells?.[0]?.[0]?.p?.body).toEqual({
      dataStream: "line one\rline two\r\n",
      textRuns: [],
      paragraphs: [{ startIndex: 8 }, { startIndex: 17 }],
    });
    expect(cells?.[1]?.[0]?.p?.body).toEqual({
      dataStream: "plain bold\r\n",
      textRuns: [{ st: 6, ed: 10, ts: { bl: 1 } }],
      paragraphs: [{ startIndex: 10 }],
    });
  });

  it("does not give a cell with only a number format the file's default font as its own", async () => {
    const cell = await openedCell((c) => {
      c.value = 0.5;
      c.numFmt = "0.0%";
    });
    expect(cell).toEqual({ v: 0.5, s: { n: { pattern: "0.0%" } } });
  });

  it("keeps the default font's name on a cell that has something of its own in it", async () => {
    const own: IStyleData = { bl: 1, ff: "Calibri", fs: 11 };
    const cell = await openedCell((c) => {
      c.value = "x";
      c.font = { bold: true, name: "Calibri", size: 11, scheme: "minor" };
    });
    expect(cell).toEqual({ v: "x", s: own });
  });
});
