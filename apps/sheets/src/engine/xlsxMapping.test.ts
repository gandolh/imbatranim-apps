import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { ICellData, IDocumentData, IStyleData, ITextRun, IWorkbookData, IWorksheetData } from "@univerjs/presets";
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

async function openedSheet(fill: (ws: ExcelJS.Worksheet) => void): Promise<Partial<IWorksheetData> | undefined> {
  const wb = new ExcelJS.Workbook();
  fill(wb.addWorksheet("S"));
  const { workbook: opened } = await parse(await wb.xlsx.writeBuffer());
  return opened.sheets?.["sheet-1"];
}

async function openedCell(fill: (cell: ExcelJS.Cell) => void): Promise<ICellData | undefined> {
  return (await openedSheet((ws) => fill(ws.getCell("A1"))))?.cellData?.[0]?.[0];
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

describe("an error", () => {
  const WORDS = ["#N/A", "#REF!", "#NAME?", "#DIV/0!", "#NULL!", "#VALUE!", "#NUM!"] as const;

  it("that no formula made opens as its word, with a mark that it is one", async () => {
    expect(await openedCell((cell) => (cell.value = { error: "#N/A" }))).toEqual({
      v: "#N/A",
      custom: { error: true },
    });
  });

  it.each(WORDS)("%s is saved as an error, a cell's own and a formula's", async (error) => {
    expect((await savedCell({ v: error, custom: { error: true } })).value).toEqual({ error });
    expect((await savedCell({ f: "=1/0", v: error })).value).toEqual({ formula: "1/0", result: { error } });
  });

  it("is only text where a person wrote the word, or wrote something else over the error", async () => {
    expect((await savedCell({ v: "#N/A" })).value).toBe("#N/A");
    expect((await savedCell({ v: "none", custom: { error: true } })).value).toBe("none");
    expect((await savedCell({ v: 7, custom: { error: true } })).value).toBe(7);
  });

  it("that the file format has no error for stays a formula's text", async () => {
    expect((await savedCell({ f: "=SEQUENCE(3)", v: "#SPILL!" })).result).toBe("#SPILL!");
  });
});

describe("the look of a cell without a value", () => {
  const YELLOW: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFCC00" } };
  const line = { style: "thin", color: { argb: "FF963634" } } as const;
  const side = { s: 1, cl: { rgb: "#963634" } };

  it("opens, in a row of its own and beside a value, and no other cell appears", async () => {
    const sheet = await openedSheet((ws) => {
      ws.getCell("B2").fill = YELLOW;
      ws.getCell("A4").value = 5;
      ws.getCell("D4").border = { bottom: line };
      ws.getCell("E4").alignment = {};
    });
    expect(sheet?.cellData).toEqual({
      1: { 1: { s: { bg: { rgb: "#FFCC00" } } } },
      3: { 0: { v: 5 }, 3: { s: { bd: { b: side } } } },
    });
  });

  it("is saved", async () => {
    const saved = await savedCell({ s: { bg: { rgb: "#FFCC00" }, bd: { b: side } } });
    expect(saved.value).toBeNull();
    expect(saved.fill).toMatchObject({ pattern: "solid", fgColor: { argb: "FFFFCC00" } });
    expect(saved.border.bottom).toEqual(line);
  });

  it("counts for the sheet's size", async () => {
    const sheet = await openedSheet((ws) => (ws.getCell("AD1200").fill = YELLOW));
    expect([sheet?.rowCount, sheet?.columnCount]).toEqual([1200, 30]);
  });

  it("is the border alone in a merged cell's other cells, whose values are never read", async () => {
    const sheet = await openedSheet((ws) => {
      ws.getCell("B8").value = "Merged";
      ws.getCell("B8").border = { top: line, bottom: line, left: line };
      ws.mergeCellsWithoutStyle("B8:D8");
      ws.getCell("C8").border = { top: line, bottom: line };
      ws.getCell("C8").fill = YELLOW;
      ws.getCell("D8").border = { top: line, bottom: line, right: line };
      ws.mergeCellsWithoutStyle("B10:C10");
      ws.getCell("C10").fill = YELLOW;
    });
    expect(sheet?.cellData).toEqual({
      7: {
        1: { v: "Merged", s: { bd: { t: side, b: side, l: side } } },
        2: { s: { bd: { t: side, b: side } } },
        3: { s: { bd: { t: side, b: side, r: side } } },
      },
    });
    const saved = new ExcelJS.Workbook();
    await saved.xlsx.load(await serialize({ ...workbook({}), sheets: { "sheet-1": sheet! } }));
    expect(saved.worksheets[0].getCell("D8").border).toEqual({ top: line, bottom: line, right: line });
    expect(saved.worksheets[0].getCell("D8").master.address).toBe("B8");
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
    const custom = { link: { address: "https://example.test/a" } };
    expect(await openedCell(link("the page"))).toEqual({ v: "the page", custom });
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

describe("an array formula", () => {
  const array = (ref: string) =>
    ({ formula: "B1:B3*2", ref, shareType: "array", result: 2 }) as ExcelJS.CellFormulaValue;

  it("opens with its range on the first cell, and a sheet as large as the range", async () => {
    const sheet = await openedSheet((ws) => (ws.getCell("A1").value = array("A1:A1200")));
    expect(sheet?.cellData?.[0]?.[0]).toEqual({ f: "=B1:B3*2", v: 2, ref: "A1:A1200" });
    expect(sheet?.rowCount).toBe(1200);
  });

  it("opens with a mark when the file says that it spills, on that sheet and cell only", async () => {
    const wb = new ExcelJS.Workbook();
    for (const name of ["One", "Two"]) {
      const ws = wb.addWorksheet(name);
      ws.getCell("A1").value = array("A1:A3");
      ws.getCell("C1").value = array("C1:C3");
      ws.getCell("E1").value = 5;
    }
    const files = unzipSync(new Uint8Array(await wb.xlsx.writeBuffer()));
    const xml = strFromU8(files["xl/worksheets/sheet2.xml"]);
    files["xl/worksheets/sheet2.xml"] = strToU8(
      xml
        .replace('<c r="A1"', '<c r="A1" cm="0"')
        .replace('<c r="C1"', '<c cm="1" r="C1"')
        .replace('<c r="E1"', '<c r="E1" cm="1"'),
    );
    const packed = zipSync(files);
    const { workbook: opened } = await parse(packed.slice().buffer);
    const marks = ["sheet-1", "sheet-2"].map((id) =>
      [0, 2, 4].map((column) => opened.sheets?.[id]?.cellData?.[0]?.[column]?.custom),
    );
    expect(marks).toEqual([
      [undefined, undefined, undefined],
      [undefined, { spills: true }, undefined],
    ]);
  });

  it("is saved as one, with the names Excel stores", async () => {
    const cell = await savedCell({ f: "=SEQUENCE(3)", v: 1, ref: "A1:A3" });
    expect(cell.value).toEqual({ formula: "_xlfn.SEQUENCE(3)", ref: "A1:A3", shareType: "array", result: 1 });
  });

  it("is not what a filled formula is, which has a range in the file as well", async () => {
    const sheet = await openedSheet((ws) => ws.fillFormula("A1:A3", "B1*2", [2, 4, 6]));
    expect(sheet?.cellData).toEqual({
      0: { 0: { f: "=B1*2", v: 2 } },
      1: { 0: { f: "=B2*2", v: 4 } },
      2: { 0: { f: "=B3*2", v: 6 } },
    });
  });

  it("is no mark on an ordinary formula, nor on a number typed over one", async () => {
    expect((await openedCell((cell) => (cell.value = { formula: "B1*2", result: 2 })))?.ref).toBeUndefined();
    expect((await savedCell({ f: "=B1*2", v: 2 })).value).toEqual({ formula: "B1*2", result: 2 });
    expect((await savedCell({ v: 5, ref: "A1:A3" })).value).toBe(5);
  });
});

describe("text that is turned, raised, lowered or underlined twice", () => {
  const RAISED = { ...PLAIN, vertAlign: "superscript" } as const;
  const styleOf = async (style: Partial<ExcelJS.Style>) =>
    (await openedCell((cell) => Object.assign(cell, { value: "x" }, style)))?.s;

  // Excel counts an angle upwards, and Univer downwards: its button that leans a text up sets -45.
  it.each([
    [45, { a: -45 }],
    [90, { a: -90 }],
    [-30, { a: 30 }],
    [-90, { a: 90 }],
    ["vertical", { a: 0, v: 1 }],
  ] as const)("leans as the file says and is saved so: %s", async (textRotation, tr) => {
    expect(await styleOf({ alignment: { textRotation, horizontal: "center" } })).toMatchObject({ tr, ht: 2 });
    expect((await savedCell({ v: "x", s: { tr, ht: 2 } })).alignment).toEqual({ textRotation, horizontal: "center" });
  });

  it("is upright when it was turned back", async () => {
    expect((await savedCell({ v: "x", s: { tr: { a: 0, v: 0 }, ht: 2 } })).alignment).toEqual({ horizontal: "center" });
    expect(await styleOf({ alignment: { horizontal: "center" } })).not.toHaveProperty("tr");
  });

  it.each([
    ["superscript", 3],
    ["subscript", 2],
  ] as const)("is %s for a whole cell", async (vertAlign, va) => {
    expect(await styleOf({ font: { ...PLAIN, vertAlign } })).toMatchObject({ va });
    expect((await savedCell({ v: "x", s: { ...{ ff: "Calibri", fs: 11 }, va } })).font).toEqual({
      ...PLAIN,
      vertAlign,
    });
  });

  it("is on the line again when it was put back", async () => {
    expect((await savedCell({ v: "x", s: { bl: 1, va: 1 } })).font).toEqual({ bold: true });
  });

  it("is raised for a part of a cell, with the rest on the line", async () => {
    const value = { richText: [{ text: "x" }, { font: RAISED, text: "2" }] };
    const cell = await openedCell((c) => (c.value = value));
    expect(cell?.p?.body?.textRuns).toEqual([{ st: 1, ed: 2, ts: { va: 3 } }]);
    expect((await savedCell(cell ?? {})).value).toEqual(value);
  });

  it("has two lines under it, or one", async () => {
    const lines = async (underline: ExcelJS.Font["underline"]) =>
      ((await styleOf({ font: { ...PLAIN, underline } })) as IStyleData).ul;
    expect(await lines("double")).toEqual({ s: 1, t: 10 });
    expect(await lines("doubleAccounting")).toEqual({ s: 1, t: 10 });
    expect(await lines("singleAccounting")).toEqual({ s: 1 });
    expect(await lines(true)).toEqual({ s: 1 });
    expect((await savedCell({ v: "x", s: { ul: { s: 1, t: 10 } } })).font).toEqual({ underline: "double" });
    expect((await savedCell({ v: "x", s: { ul: { s: 1, t: 12 } } })).font).toEqual({ underline: true });
    expect((await savedCell({ v: "x", s: { bl: 1, ul: { s: 0, t: 10 } } })).font).toEqual({ bold: true });
  });

  it("has no line under it when the file says that it has none, for a cell and for a part of one", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("S");
    ws.getCell("A1").value = "x";
    ws.getCell("A1").font = { ...PLAIN, size: 14, underline: "double" };
    const [bold, twice] = [{ ...PLAIN, bold: true } as const, { ...PLAIN, underline: "double" } as const];
    const richText = [
      { font: bold, text: "one " },
      { font: twice, text: "two" },
    ];
    ws.getCell("B1").value = { richText };
    const files = unzipSync(new Uint8Array(await wb.xlsx.writeBuffer()));
    const FONTS = ["xl/styles.xml", "xl/sharedStrings.xml"];
    for (const part of FONTS) {
      files[part] = strToU8(strFromU8(files[part]).replace('<u val="double"/>', '<u val="none"/>'));
    }
    const { workbook: opened } = await parse(zipSync(files).slice().buffer);
    const [cell, parted] = Object.values(opened.sheets?.["sheet-1"]?.cellData?.[0] ?? {});
    expect(cell.s).toEqual({ ff: "Calibri", fs: 14 });
    expect(parted.p?.body?.textRuns).toEqual([{ st: 0, ed: 4, ts: { bl: 1 } }]);
    const after = unzipSync(new Uint8Array(await serialize(opened as IWorkbookData)));
    expect(FONTS.map((part) => strFromU8(after[part])).join("")).not.toMatch(/<u[\s/>]/);
  });
});

describe("what a workbook says about itself", () => {
  const CORE = "docProps/core.xml";
  const FACTS = {
    creator: "Ana & Co",
    title: 'The "north" orchard',
    subject: "Kilos",
    keywords: "apples, pears",
    description: "line one\nline two <end>",
    category: "Harvest",
    contentStatus: "Draft",
    language: "ro-RO",
    company: "Orchard & Sons",
    manager: "Ion",
    created: new Date("2019-03-04T05:06:07Z"),
  };

  async function file(facts: object, edit = (xml: string) => xml): Promise<ArrayBuffer> {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("S").getCell("A1").value = 1;
    Object.assign(wb, { modified: new Date("2019-05-06T07:08:09Z"), lastModifiedBy: "Somebody", ...facts });
    const files = unzipSync(new Uint8Array(await wb.xlsx.writeBuffer()));
    files[CORE] = strToU8(edit(strFromU8(files[CORE])));
    return zipSync(files).slice().buffer;
  }

  async function savedAgain(bytes: ArrayBuffer): Promise<ExcelJS.Workbook> {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await serialize((await parse(bytes)).workbook as IWorkbookData));
    return wb;
  }

  it("is in the saved file: its author, title, the time it was made and the rest", async () => {
    expect(await savedAgain(await file(FACTS))).toMatchObject(FACTS);
  });

  it("names nobody else as the one who changed it, and has a new time for the change", async () => {
    const wb = await savedAgain(await file(FACTS));
    expect(wb.lastModifiedBy).toBe("Unknown");
    expect(wb.modified.getTime()).toBeGreaterThan(new Date("2026-01-01").getTime());
  });

  it("has no time that can't be read, and keeps the rest", async () => {
    const bytes = await file(FACTS, (xml) => xml.replace("2019-03-04T05:06:07Z", "last spring"));
    expect((await parse(bytes)).workbook.custom?.about).not.toHaveProperty("created");
    expect((await savedAgain(bytes)).title).toBe(FACTS.title);
  });

  it("is nothing when the file says nothing", async () => {
    const bytes = await file({}, (xml) => xml.replace(/<(dc:creator|dcterms:created)[^>]*>[^<]*<[^>]*>/g, ""));
    expect((await parse(bytes)).workbook.custom).toBeUndefined();
    expect((await savedAgain(bytes)).creator).toBe("Unknown");
  });
});
