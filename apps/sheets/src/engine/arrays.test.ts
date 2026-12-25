import ExcelJS from "exceljs";
import { strFromU8, unzipSync } from "fflate";
import { afterEach, describe, expect, it } from "vitest";
import type { ICellData, IWorkbookData } from "@univerjs/presets";
import { putArrays, SET_ARRAYS, takeSpilledValues, type Arrays } from "./arrays";
import { univerToCsv } from "./csv";
import { parse, serialize } from "./xlsxMapping";

type Cells = Record<number, Record<number, ICellData>>;

const workbook = (...sheets: Cells[]): IWorkbookData =>
  ({
    id: "wb",
    name: "wb",
    styles: {},
    sheetOrder: sheets.map((_, i) => `s${i}`),
    sheets: Object.fromEntries(sheets.map((cellData, i) => [`s${i}`, { id: `s${i}`, name: `S${i}`, cellData }])),
  }) as unknown as IWorkbookData;

const range = (startRow: number, startColumn: number, endRow: number, endColumn: number) => ({
  startRow,
  startColumn,
  endRow,
  endColumn,
});
const number = (v: number) => ({ v, t: 2 });
const arraysOf = (ranges: object, values: object): Arrays =>
  ({ arrayFormulaRange: { wb: { s0: ranges } }, arrayFormulaCellData: { wb: { s0: values } } }) as Arrays;

const PRODUCTS = { f: "=A1:A3*B1:B3", v: 10, ref: "C1:C3" };
const COLUMN = { 0: { 2: range(0, 2, 2, 2) } };
const COLUMN_VALUES = { 0: { 2: number(10) }, 1: { 2: number(40) }, 2: { 2: number(90) } };

describe("takeSpilledValues", () => {
  it("moves the other cells' values out and leaves the first cell, the looks and the cells around", () => {
    const wb = workbook({
      0: { 1: { v: 1 }, 2: { ...PRODUCTS }, 3: { v: 5 } },
      1: { 2: { v: 40, s: { bl: 1 }, custom: { link: { address: "x" } } } },
      2: { 2: { v: 90 } },
      3: { 2: { v: "below" } },
    });
    expect(takeSpilledValues(wb)).toEqual(arraysOf(COLUMN, COLUMN_VALUES));
    expect(wb.sheets.s0.cellData).toEqual({
      0: { 1: { v: 1 }, 2: PRODUCTS, 3: { v: 5 } },
      1: { 2: { s: { bl: 1 }, custom: { link: { address: "x" } } } },
      2: {},
      3: { 2: { v: "below" } },
    });
  });

  it("takes words, words on two lines, truth values and errors as what they are", () => {
    const lines = { body: { dataStream: "one\rtwo\r\n" } } as unknown as ICellData["p"];
    const wb = workbook({
      0: { 0: { f: "=F1:F5", ref: "A1:A5", v: 1, t: 3 } },
      1: { 0: { v: "yes" } },
      2: { 0: { p: lines } },
      3: { 0: { v: 0, t: 3 } },
      4: { 0: { v: "#N/A", custom: { error: true } } },
    });
    expect(takeSpilledValues(wb)?.arrayFormulaCellData.wb.s0).toEqual({
      0: { 0: { v: 1, t: 3 } },
      1: { 0: { v: "yes", t: 1 } },
      2: { 0: { v: "one\ntwo", t: 1 } },
      3: { 0: { v: 0, t: 3 } },
      4: { 0: { v: "#N/A", t: 1 } },
    });
    expect(wb.sheets.s0.cellData).toEqual({
      0: { 0: { f: "=F1:F5", ref: "A1:A5", v: 1, t: 3 } },
      1: {},
      2: {},
      3: {},
      4: {},
    });
  });

  it("has nothing for an array in one cell, one without saved results, and a range it can't read", () => {
    const cells = () => ({
      0: {
        0: { f: "=SUM(B1:B3*C1:C3)", v: 5, ref: "A1" },
        3: { f: "=B1:B3", ref: "D1:D3" },
        5: { f: "=B1", ref: "?" },
      },
      1: { 0: { v: 7 }, 5: { v: 8 } },
    });
    const wb = workbook(cells());
    expect(takeSpilledValues(wb)).toBeNull();
    expect(wb.sheets.s0.cellData).toEqual(cells());
  });

  it("leaves a cell of the range that has a formula of its own", () => {
    const wb = workbook({ 0: { 2: { ...PRODUCTS } }, 1: { 2: { f: "=1+1", v: 2 } }, 2: { 2: { v: 90 } } });
    expect(takeSpilledValues(wb)?.arrayFormulaCellData.wb.s0).toEqual({ 0: { 2: number(10) }, 2: { 2: number(90) } });
    expect(wb.sheets.s0.cellData?.[1]?.[2]).toEqual({ f: "=1+1", v: 2 });
  });
});

describe("putArrays", () => {
  const put = (cells: Cells, arrays: Arrays | null) => {
    const wb = workbook(cells);
    putArrays(wb, arrays);
    return wb.sheets.s0.cellData;
  };

  it("puts each value in its cell, beside its look, and names the range Univer has over the file's", () => {
    expect(
      put(
        { 1: { 2: { ...PRODUCTS } }, 2: { 2: { s: { bl: 1 }, custom: { link: 1 } } } },
        arraysOf({ 1: { 2: range(1, 2, 3, 2) } }, { 1: { 2: number(10) }, 2: { 2: number(40) }, 3: { 2: number(90) } }),
      ),
    ).toEqual({
      1: { 2: { ...PRODUCTS, ref: "C2:C4" } },
      2: { 2: { s: { bl: 1 }, custom: { link: 1 }, ...number(40) } },
      3: { 2: number(90) },
    });
  });

  it("marks an error among the values, and writes the 0 that Sheets shows for an empty one", () => {
    const cells = put(
      { 0: { 0: { f: "=F1:F3", v: 1 } } },
      arraysOf(
        { 0: { 0: range(0, 0, 2, 0) } },
        { 0: { 0: number(1) }, 1: { 0: { v: "#DIV/0!", t: 1 } }, 2: { 0: { v: null } } },
      ),
    );
    expect(cells).toMatchObject({
      0: { 0: { ref: "A1:A3" } },
      1: { 0: { v: "#DIV/0!", custom: { error: true } } },
      2: { 0: number(0) },
    });
  });

  it("names no range over a number typed into the array, and leaves the number", () => {
    const blocked = { f: "=A1:A3*B1:B3", v: "#SPILL!", t: 1 };
    expect(
      put(
        { 0: { 2: { ...blocked, ref: "C1:C3" } }, 1: { 2: number(7) } },
        arraysOf(COLUMN, { 0: { 2: { v: "#SPILL!", t: 1 } } }),
      ),
    ).toEqual({ 0: { 2: blocked }, 1: { 2: number(7) } });
  });

  it("names no range for an array that is too long for its sheet", () => {
    const long = { f: "=SEQUENCE(2000)", v: "#SPILL!", t: 1 };
    const arrays = arraysOf({ 0: { 0: range(0, 0, 1999, 0) } }, { 0: { 0: { v: "#SPILL!", t: 1 } } });
    expect(put({ 0: { 0: { ...long } } }, arrays)).toEqual({ 0: { 0: long } });
  });

  it.each([
    ["a number", number(7)],
    ["a formula", { f: "=1+1" }],
    ["a document", { p: { body: { dataStream: "x\r\n" } } as unknown as ICellData["p"] }],
  ])("names no range over %s that Univer has not seen yet, and overwrites nothing", (_what, own) => {
    expect(put({ 0: { 2: { ...PRODUCTS } }, 1: { 2: own } }, arraysOf(COLUMN, COLUMN_VALUES))).toEqual({
      0: { 2: { f: PRODUCTS.f, v: 10 } },
      1: { 2: own },
      2: { 2: number(90) },
    });
  });

  it("names the file's range, where the formula is now, when the array can't be computed", () => {
    const unknown = { f: "=A2:A4*FOO(B2:B4)", v: "#NAME?", ref: "C1:D3" };
    expect(put({ 1: { 2: { ...unknown } } }, null)).toEqual({ 1: { 2: { ...unknown, ref: "C2:D4" } } });
  });

  it("names one cell for a formula that has one result, whatever range the file had", () => {
    const sum = (ref: string) => ({ f: "=SUM(A1:A3)", v: 6, ref });
    expect(put({ 4: { 2: sum("C1:C3"), 27: sum("E2") } }, null)).toEqual({ 4: { 2: sum("C5"), 27: sum("AB5") } });
  });

  it("leaves a formula without a range alone", () => {
    const cells = { 0: { 0: { f: "=B1*2", v: 4 } } };
    expect(put(structuredClone(cells), null)).toEqual(cells);
  });

  it("names no range that another array's values are in", () => {
    const cells = put(
      { 0: { 2: { f: "=FOO(A1:A3)", v: "#NAME?", ref: "C1:C3" } }, 1: { 1: { f: "=SEQUENCE(1,3)", v: 1 } } },
      arraysOf({ 1: { 1: range(1, 1, 1, 3) } }, { 1: { 1: number(1), 2: number(2), 3: number(3) } }),
    );
    expect(cells?.[0]?.[2]).toEqual({ f: "=FOO(A1:A3)", v: "#NAME?" });
    expect(cells?.[1]).toMatchObject({ 1: { ref: "B2:D2" }, 2: number(2), 3: number(3) });
  });
});

describe("with Univer's own engine", () => {
  let stop = () => {};
  afterEach(() => stop());

  async function open(bytes: ArrayBuffer) {
    const { createUniver, LocaleType, merge } = await import("@univerjs/presets");
    const { UniverSheetsNodeCorePreset } = await import("@univerjs/presets/preset-sheets-node-core");
    const enUS = (await import("@univerjs/presets/preset-sheets-node-core/locales/en-US")).default;
    const { univer, univerAPI } = createUniver({
      locale: LocaleType.EN_US,
      locales: { [LocaleType.EN_US]: merge({}, enUS) },
      presets: [UniverSheetsNodeCorePreset()],
    });
    stop = () => univer.dispose();
    let arrays: Arrays | null = null;
    univerAPI.onCommandExecuted(({ id, params }) => {
      if (id === SET_ARRAYS) arrays = params as Arrays;
    });
    const { workbook: data } = await parse(bytes);
    const seeds = takeSpilledValues(data);
    const wb = univerAPI.createWorkbook(data);
    if (seeds) await univerAPI.executeCommand(SET_ARRAYS, seeds);
    const calculated = () => univerAPI.getFormula().onCalculationResultApplied(30_000);
    await calculated();
    const saved = async () => {
      await calculated();
      const snapshot = wb.save();
      putArrays(snapshot, arrays);
      return snapshot;
    };
    return { sheet: wb.getActiveSheet(), saved };
  }

  async function book() {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Rows");
    ws.addRows([
      [1, 10],
      [2, 20],
      [3, 30],
    ]);
    const array = (address: string, ref: string, formula: string, result: number) =>
      (ws.getCell(address).value = { formula, ref, shareType: "array", result } as ExcelJS.CellFormulaValue);
    array("C1", "C1:C3", "A1:A3*B1:B3", 10);
    ws.getCell("C2").value = 40;
    ws.getCell("C3").value = 90;
    array("F1", "F1", "SUM(A1:A3*B1:B3)", 140);
    ws.getCell("E1").value = { formula: "SUM(C1:C3)", result: 140 };
    ws.getCell("E2").value = { formula: "SUM(C1:C3)+H1", result: 140 };
    return wb.xlsx.writeBuffer();
  }

  const xmlOf = async (snapshot: IWorkbookData) =>
    strFromU8(unzipSync(new Uint8Array(await serialize(snapshot)))["xl/worksheets/sheet1.xml"]);
  const cellXml = (xml: string, address: string) => new RegExp(`<c r="${address}"[^>]*>(.*?)</c>`).exec(xml)?.[1] ?? "";

  it("a changed cell recomputes the array, a sum reads its values, and a row above moves it", async () => {
    const { sheet, saved } = await open(await book());
    sheet.getRange("H1").setValue(1);
    expect((await saved()).sheets["sheet-1"].cellData?.[1]?.[4]?.v).toBe(141);
    sheet.getRange("A2").setValue(5);
    sheet.insertRowBefore(0);
    const xml = await xmlOf(await saved());
    expect(cellXml(xml, "C2")).toBe('<f t="array" ref="C2:C4">A2:A4*B2:B4</f><v>10</v>');
    expect(cellXml(xml, "C3")).toBe("<v>100</v>");
    expect(cellXml(xml, "C4")).toBe("<v>90</v>");
    expect(cellXml(xml, "E2")).toBe("<f>SUM(C2:C4)</f><v>200</v>");
    expect(cellXml(xml, "F2")).toBe('<f t="array" ref="F2">SUM(A2:A4*B2:B4)</f><v>200</v>');
  }, 60_000);

  it("a number typed into the array is in the file with no range over it, and the array is back without it", async () => {
    const { sheet, saved } = await open(await book());
    sheet.getRange("C2").setValue(7);
    const xml = await xmlOf(await saved());
    expect(cellXml(xml, "C2")).toBe("<v>7</v>");
    expect(cellXml(xml, "C1")).toBe("<f>A1:A3*B1:B3</f><v>#SPILL!</v>");
    expect(cellXml(xml, "C3")).toBe("");
    expect([...xml.matchAll(/ref="([^"]+)"/g)].map(([, ref]) => ref)).toEqual(["A1:F3", "F1"]);

    sheet.getRange("C2").clearContent();
    const back = await xmlOf(await saved());
    expect(cellXml(back, "C1")).toBe('<f t="array" ref="C1:C3">A1:A3*B1:B3</f><v>10</v>');
    expect(cellXml(back, "C2")).toBe("<v>40</v>");
  }, 60_000);

  it("an array typed in Sheets is saved whole, in both kinds of file", async () => {
    const { sheet, saved } = await open(await book());
    sheet.getRange("J1").setValue("=SEQUENCE(3)");
    const snapshot = await saved();
    const xml = await xmlOf(snapshot);
    expect(cellXml(xml, "J1")).toBe('<f t="array" ref="J1:J3">_xlfn.SEQUENCE(3)</f><v>1</v>');
    expect([cellXml(xml, "J2"), cellXml(xml, "J3")]).toEqual(["<v>2</v>", "<v>3</v>"]);
    expect(univerToCsv(snapshot).split(/\r?\n/).slice(0, 3)).toEqual([
      "1,10,10,,140,140,,,,1",
      "2,20,40,,140,,,,,2",
      "3,30,90,,,,,,,3",
    ]);
  }, 60_000);

  it("a formula typed over the first cell of either array is one cell's array", async () => {
    const { sheet, saved } = await open(await book());
    sheet.getRange("C1").setValue("=SUM(A1:A3)");
    sheet.getRange("F1").setValue("=MAX(A1:A3*B1:B3)");
    const xml = await xmlOf(await saved());
    expect(cellXml(xml, "C1")).toBe('<f t="array" ref="C1">SUM(A1:A3)</f><v>6</v>');
    expect(cellXml(xml, "F1")).toBe('<f t="array" ref="F1">MAX(A1:A3*B1:B3)</f><v>90</v>');
    expect(cellXml(xml, "C2")).toBe("");
  }, 60_000);
});
