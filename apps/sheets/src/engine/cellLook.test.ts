import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { ICellData, IStyleData, IWorkbookData } from "@univerjs/presets";
import { parse, serialize } from "./xlsxMapping";

type Look = Partial<ExcelJS.Style>;
type Fill = (ws: ExcelJS.Worksheet) => void;

const RED = { argb: "FFCC0000" };
const BLUE = { argb: "FF336699" };
// The first accent of the theme that ExcelJS writes into every file.
const ACCENT = { theme: 4 } as Partial<ExcelJS.Color>;
const ACCENT_AS_RGB = { argb: "FF4F81BD" };

async function opened(fill: Fill, edit: (stylesXml: string) => string = (xml) => xml): Promise<IWorkbookData> {
  const wb = new ExcelJS.Workbook();
  fill(wb.addWorksheet("S"));
  const files = unzipSync(new Uint8Array(await wb.xlsx.writeBuffer()));
  files["xl/styles.xml"] = strToU8(edit(strFromU8(files["xl/styles.xml"])));
  return (await parse(zipSync(files).slice().buffer)).workbook as IWorkbookData;
}

async function saved(workbook: IWorkbookData): Promise<ExcelJS.Worksheet> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await serialize(workbook));
  return wb.worksheets[0];
}

const cellOf = (workbook: IWorkbookData, row = 0, column = 0): ICellData =>
  workbook.sheets["sheet-1"].cellData?.[row]?.[column] ?? {};

const looking = (look: Look): Fill => {
  return (ws) => void Object.assign(ws.getCell("A1"), look);
};

const line = (style: ExcelJS.BorderStyle, color: Partial<ExcelJS.Color> = BLUE) => ({ style, color });
const hatched = (fgColor: Partial<ExcelJS.Color>): Look => ({
  fill: { type: "pattern", pattern: "lightUp", fgColor, bgColor: { argb: "FFFFFFCC" } },
});
const graded: Look = {
  fill: {
    type: "gradient",
    gradient: "angle",
    degree: 45,
    stops: [0, 1].map((position) => ({ position, color: BLUE })),
  },
};
const gradedFromTheMiddle: Look = {
  fill: {
    type: "gradient",
    gradient: "path",
    center: { left: 0.5, top: 0.25 },
    stops: [
      { position: 0, color: RED },
      { position: 1, color: BLUE },
    ],
  },
};
const placed = (alignment: Partial<ExcelJS.Alignment>): Look => ({ alignment });
const underlined = (underline: "singleAccounting" | "doubleAccounting"): Look => ({ font: { size: 14, underline } });

describe("a look that Sheets has no word for", () => {
  it.each<[string, Look]>([
    ["a hatched fill with its two colours", hatched(BLUE)],
    ["a hatched fill without a colour", { fill: { type: "pattern", pattern: "gray125" } }],
    ["a graded fill", graded],
    ["a fill graded from a point", gradedFromTheMiddle],
    ["an indent from the left", placed({ horizontal: "left", indent: 2 })],
    ["an indent alone", placed({ indent: 1 })],
    ["text repeated to fill the cell", placed({ horizontal: "fill" })],
    ["centring across several cells", placed({ horizontal: "centerContinuous", vertical: "top" })],
    ["text spread to both sides, with an indent", placed({ horizontal: "distributed", indent: 3 })],
    ["text set out to both sides", placed({ horizontal: "justify", vertical: "justify" })],
    ["text spread from top to bottom", placed({ vertical: "distributed" })],
    ["text that shrinks to fit", placed({ shrinkToFit: true })],
    ["text read from the right", placed({ readingOrder: "rtl" })],
    ["text read from the left", placed({ readingOrder: "ltr" })],
    ["an accounting underline", underlined("singleAccounting")],
    ["a double accounting underline", underlined("doubleAccounting")],
    ["a line up and one down", { border: { diagonal: { ...line("thin"), up: true, down: true } } }],
    [
      "a dotted line down beside an edge",
      { border: { top: line("thin"), diagonal: { ...line("dotted"), down: true } } },
    ],
    ["thin lines of two kinds", { border: { left: line("dashDot"), right: line("dashDotDot") } }],
    ["thicker lines of two kinds", { border: { top: line("mediumDashed"), bottom: line("mediumDashDot") } }],
    ["the last two kinds of line", { border: { top: line("mediumDashDotDot"), bottom: line("slantDashDot") } }],
  ])("is in the saved file: %s", async (_name, look) => {
    const ws = await saved(await opened(looking(look)));
    expect(ws.getCell("A1").style).toMatchObject(look);
    expect(ws.getCell("A1").alignment).toEqual(look.alignment);
  });

  it("has a theme's colours as RGB, because the saved workbook has another theme", async () => {
    const ws = await saved(await opened(looking(hatched(ACCENT))));
    expect(ws.getCell("A1").fill).toEqual(hatched(ACCENT_AS_RGB).fill);
    const diagonal = { style: "thin", color: ACCENT, up: true, down: false } as const;
    const crossed = await saved(await opened(looking({ border: { diagonal } })));
    expect(crossed.getCell("A1").border.diagonal).toMatchObject({ color: ACCENT_AS_RGB, up: true });
  });

  it("is kept on an empty cell, which counts for the sheet's size", async () => {
    const workbook = await opened((ws) => {
      ws.getCell("A1").value = "over three";
      for (const at of ["A1", "B1", "C1"]) ws.getCell(at).alignment = { horizontal: "centerContinuous" };
      ws.getCell("Z1200").alignment = { indent: 1 };
    });
    expect(workbook.sheets["sheet-1"]).toMatchObject({ rowCount: 1200, columnCount: 26 });
    const ws = await saved(workbook);
    expect(["B1", "C1", "Z1200"].map((at) => ws.getCell(at).alignment)).toEqual([
      { horizontal: "centerContinuous" },
      { horizontal: "centerContinuous" },
      { indent: 1 },
    ]);
  });

  it("is only the lines in a merged cell's other cells", async () => {
    const workbook = await opened((ws) => {
      ws.mergeCells("A1:B1");
      ws.getCell("B1").style = { border: { right: line("dashDot") }, alignment: { indent: 4 } };
    });
    const b1 = (await saved(workbook)).findCell(1, 2);
    expect(b1?.style.border).toEqual({ right: line("dashDot") });
    expect(b1?.style.alignment).toBeUndefined();
  });

  it("is nothing on a cell whose reading order comes from its text, which Google's files say of every cell", async () => {
    const fromText = (xml: string) => xml.replace('readingOrder="1"', 'readingOrder="0"');
    const workbook = await opened(looking({ ...placed({ readingOrder: "ltr" }), font: { bold: true } }), fromText);
    expect(cellOf(workbook).s).toEqual({ bl: 1 });
  });
});

describe("what a person sets in Sheets", () => {
  // The style as Univer hands it back after the change.
  async function changed(look: Look, change: (style: IStyleData) => IStyleData): Promise<ExcelJS.Cell> {
    const workbook = await opened(looking(look));
    const cell = cellOf(workbook);
    cell.s = change(cell.s as IStyleData);
    return (await saved(workbook)).getCell("A1");
  }
  const CENTRE = 2;
  const MIDDLE = 2;
  const THIN = 1;

  it("is a fill in place of the file's hatching", async () => {
    const cell = await changed(hatched(BLUE), (style) => ({ ...style, bg: { rgb: "#ff0000" } }));
    expect(cell.fill).toEqual({ type: "pattern", pattern: "solid", fgColor: { argb: "FFFF0000" } });
  });

  it("is a place in the cell in place of the file's, and takes the indent of another place away", async () => {
    const across = placed({ horizontal: "centerContinuous", vertical: "justify" });
    const centred = await changed(across, (style) => ({ ...style, ht: CENTRE, vt: MIDDLE }));
    expect(centred.alignment).toEqual({ horizontal: "center", vertical: "middle" });
    const indented = await changed(placed({ horizontal: "left", indent: 2 }), (style) => ({ ...style, ht: CENTRE }));
    expect(indented.alignment).toEqual({ horizontal: "center" });
  });

  it("is no underline, or another one, in place of the file's", async () => {
    const none = await changed(underlined("singleAccounting"), ({ ul: _ul, ...style }) => style);
    expect(none.font.underline).toBeUndefined();
    const single = await changed(underlined("doubleAccounting"), (style) => ({ ...style, ul: { s: 1 } }));
    expect(single.font.underline).toBe(true);
  });

  it("is an edge of another colour or kind in place of the file's, with the other edges as they were", async () => {
    const lines: Look = { border: { top: line("dashDot"), bottom: line("mediumDashed"), left: line("slantDashDot") } };
    const cell = await changed(lines, (style) => ({
      ...style,
      bd: { ...style.bd, t: { s: 4, cl: { rgb: "#CC0000" } }, b: { s: THIN, cl: { rgb: "#336699" } } },
    }));
    expect(cell.border).toEqual({ top: line("dashed", RED), bottom: line("thin"), left: line("slantDashDot") });
  });
});
