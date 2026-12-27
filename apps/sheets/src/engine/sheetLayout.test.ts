import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { IWorkbookData, IWorksheetData } from "@univerjs/presets";
import { parse, serialize } from "./xlsxMapping";

type Sheets = Partial<IWorksheetData>[];

type Parts = Record<string, (xml: string) => string>;

function withParts(bytes: ArrayBuffer, parts: Parts): ArrayBuffer {
  const files = unzipSync(new Uint8Array(bytes));
  for (const [name, edit] of Object.entries(parts)) files[name] = strToU8(edit(strFromU8(files[name])));
  return zipSync(files).slice().buffer;
}

async function opened(fill: (wb: ExcelJS.Workbook) => void, parts: Parts = {}) {
  const wb = new ExcelJS.Workbook();
  fill(wb);
  const { workbook } = await parse(withParts(await wb.xlsx.writeBuffer(), parts));
  return {
    workbook: workbook as IWorkbookData,
    sheets: (workbook.sheetOrder ?? []).map((id): Partial<IWorksheetData> => workbook.sheets?.[id] ?? {}),
  };
}

async function savedFile(workbook: IWorkbookData): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await serialize(workbook));
  return wb;
}

function workbookOf(...sheets: Sheets): IWorkbookData {
  const ids = sheets.map((_, i) => `s${i + 1}`);
  return {
    id: "w",
    name: "w",
    styles: {},
    sheetOrder: ids,
    sheets: Object.fromEntries(sheets.map((sheet, i) => [ids[i], { id: ids[i], name: `S${i + 1}`, ...sheet }])),
  } as unknown as IWorkbookData;
}

const saved = (...sheets: Sheets) => savedFile(workbookOf(...sheets));

function tidyTable(wb: ExcelJS.Workbook) {
  const ws = wb.addWorksheet("Table", { views: [{ state: "frozen", xSplit: 1, ySplit: 2 }] });
  ws.getCell("A1").value = "Household budget";
  ws.mergeCells("A1:C1");
  ws.getCell("A2").value = "Rent";
  ws.getCell("F2").value = "secret note";
  ws.getColumn(1).width = 32;
  ws.getColumn(2).width = 14.7109375;
  ws.getColumn(3).width = 9.01;
  ws.getColumn(6).hidden = true;
  ws.getRow(3).height = 40;
  ws.getCell("A5").value = "hidden row";
  ws.getRow(5).hidden = true;
  wb.addWorksheet("Lists", { state: "hidden" }).getCell("A1").value = "x";
}

function grouped(wb: ExcelJS.Workbook) {
  const ws = wb.addWorksheet("Groups", {
    properties: { outlineProperties: { summaryBelow: false, summaryRight: true } },
  });
  ws.properties.outlineLevelRow = 3;
  ws.properties.outlineLevelCol = 3;
  ws.getCell("A16").value = "in the group";
  for (const r of [16, 17, 18]) {
    ws.getRow(r).height = 20;
    ws.getRow(r).hidden = true;
    ws.getRow(r).outlineLevel = r === 17 ? 2 : 1;
  }
  ws.getCell("A19").value = "in it too, and shown";
  ws.getRow(19).outlineLevel = 1;
  ws.getColumn(7).outlineLevel = 1;
  ws.getColumn(8).outlineLevel = 1;
}

describe("a sheet's layout, opened", () => {
  it("has the file's widths at 7 pixels a character and its heights at 96 pixels to 72 points", async () => {
    const { sheets } = await opened(tidyTable);
    expect(sheets[0].columnData).toEqual({ 0: { w: 224 }, 1: { w: 103 }, 2: { w: 63 }, 5: { w: 63, hd: 1 } });
    expect(sheets[0].rowData?.[2]?.h).toBeCloseTo(53.333, 3);
    expect(sheets[0].rowData?.[2]?.ia).toBe(0);
  });

  it("has its hidden rows, columns and sheets, its merges and its frozen panes", async () => {
    const { sheets } = await opened(tidyTable);
    expect(sheets[0].rowData?.[4]).toEqual({ hd: 1 });
    expect(sheets[0].columnData?.[5]?.hd).toBe(1);
    expect(sheets.map((sheet) => sheet.hidden)).toEqual([0, 1]);
    expect(sheets[0].mergeData).toEqual([{ startRow: 0, startColumn: 0, endRow: 0, endColumn: 2 }]);
    expect(sheets[0].freeze).toEqual({ xSplit: 1, startColumn: 1, ySplit: 2, startRow: 2 });
  });

  it("freezes only the rows when only rows are frozen", async () => {
    const { sheets } = await opened((wb) => wb.addWorksheet("S", { views: [{ state: "frozen", ySplit: 1 }] }));
    expect(sheets[0].freeze).toEqual({ xSplit: 0, startColumn: -1, ySplit: 1, startRow: 1 });
  });

  it("gives every shown column the sheet's own default width, when the file has one", async () => {
    const { sheets } = await opened((wb) => {
      const ws = wb.addWorksheet("S", { properties: { defaultColWidth: 20 } });
      ws.getColumn(2).width = 10;
    });
    expect(sheets[0].columnData?.[0]).toEqual({ w: 140 });
    expect(sheets[0].columnData?.[1]).toEqual({ w: 70 });
    expect(sheets[0].columnData?.[19]).toEqual({ w: 140 });
    expect(sheets[0].columnData?.[20]).toBeUndefined();
  });

  it("reads no column or row past the size the sheet is shown at", async () => {
    const { sheets } = await opened((wb) => {
      const ws = wb.addWorksheet("S");
      ws.getCell("V1").value = "column 22";
      for (let c = 1; c <= 60; c++) ws.getColumn(c).width = 12;
      ws.getRow(1000).height = 30;
      ws.getRow(1001).height = 30;
    });
    expect(Object.keys(sheets[0].columnData ?? {})).toHaveLength(22);
    expect(Object.keys(sheets[0].rowData ?? {})).toEqual(["999"]);
  });

  it("is large enough for a merge that reaches past the data", async () => {
    const { sheets } = await opened((wb) => wb.addWorksheet("S").mergeCells("A1:Z1200"));
    expect(sheets[0]).toMatchObject({ rowCount: 1200, columnCount: 26 });
  });

  it("shows the first sheet when the file hides them all", async () => {
    const { sheets } = await opened((wb) => {
      wb.addWorksheet("One", { state: "hidden" });
      wb.addWorksheet("Two", { state: "veryHidden" });
    });
    expect(sheets.map((sheet) => sheet.hidden)).toEqual([0, 1]);
  });
});

describe("what Univer has no word for, opened", () => {
  const SHEET = "xl/worksheets/sheet1.xml";
  const tall = (defaultRowHeight: number) => (wb: ExcelJS.Workbook) =>
    wb.addWorksheet("S", { properties: { defaultRowHeight } }).getCell("A1");

  it("takes the default height that a person set, and marks it as the file's own", async () => {
    const { sheets } = await opened(tall(30));
    expect(sheets[0]).toMatchObject({ defaultRowHeight: 40, custom: { ownRowHeight: true } });
    const words = await opened(tall(30), { [SHEET]: (xml) => xml.replace('customHeight="1"', 'customHeight="true"') });
    expect(words.sheets[0].defaultRowHeight).toBe(40);
  });

  it("takes no default height that nobody chose", async () => {
    for (const attribute of ["", 'customHeight="0"']) {
      const { sheets } = await opened(tall(14.4), { [SHEET]: (xml) => xml.replace('customHeight="1"', attribute) });
      expect(sheets[0].defaultRowHeight).toBeUndefined();
      expect(sheets[0].custom).toBeUndefined();
    }
  });

  it.each([
    ["", ""],
    [", written from the root of the package", "/xl/"],
  ])("finds a sheet's own part through the workbook's list and its relationships%s", async (_how, root) => {
    const { sheets } = await opened(
      (wb) => {
        wb.addWorksheet('Oak & "Elm"');
        wb.addWorksheet("Plain", { properties: { defaultRowHeight: 30 } });
        wb.addWorksheet("Low", { properties: { defaultRowHeight: 14.4 } });
      },
      {
        "xl/worksheets/sheet3.xml": (xml) => xml.replace('customHeight="1"', ""),
        "xl/_rels/workbook.xml.rels": (xml) =>
          xml.replace(/"worksheets\/sheet([12])\.xml"/g, (_all, n) => `"${root}worksheets/sheet${3 - Number(n)}.xml"`),
      },
    );
    expect(sheets.map((sheet) => sheet.defaultRowHeight)).toEqual([40, undefined, undefined]);
  });

  it("notes the level of a grouped row and column, and where a group's summary stands", async () => {
    const { sheets } = await opened(grouped, { [SHEET]: (xml) => xml.replace(/ width="9"/g, "") });
    expect(sheets[0].rowData?.[15]).toMatchObject({ hd: 1, custom: { outlineLevel: 1 } });
    expect(sheets[0].rowData?.[16]).toMatchObject({ hd: 1, custom: { outlineLevel: 2 } });
    expect(sheets[0].rowData?.[18]).toEqual({ custom: { outlineLevel: 1 } });
    expect(sheets[0].rowData?.[14]).toBeUndefined();
    expect([5, 6, 7, 8].map((c) => sheets[0].columnData?.[c]?.custom?.outlineLevel)).toEqual([
      undefined,
      1,
      1,
      undefined,
    ]);
    expect(sheets[0].custom).toEqual({ summaryBelow: false });
  });

  it("notes a very hidden sheet, which is hidden like any other", async () => {
    const { sheets } = await opened((wb) => {
      wb.addWorksheet("One");
      wb.addWorksheet("Two", { state: "hidden" });
      wb.addWorksheet("Three", { state: "veryHidden" });
    });
    expect(sheets.map((sheet) => sheet.hidden)).toEqual([0, 1, 1]);
    expect(sheets.map((sheet) => sheet.custom)).toEqual([undefined, undefined, { veryHidden: true }]);
  });
});

describe("what Univer has no word for, saved", () => {
  const rowHeight = async (sheet: Partial<IWorksheetData>) =>
    (await saved({ cellData: {}, ...sheet })).worksheets[0].properties.defaultRowHeight;

  it("is a default height only for a sheet that had its own", async () => {
    expect(await rowHeight({ defaultRowHeight: 24 })).toBe(15);
    expect(await rowHeight({ defaultRowHeight: 40, custom: { ownRowHeight: true } })).toBe(30);
    expect(await rowHeight({ defaultRowHeight: 24, custom: { ownRowHeight: true } })).toBe(18);
  });

  it("is a default height of 15 points too, which ExcelJS takes for nobody's", async () => {
    const own = { cellData: {}, defaultRowHeight: 20, custom: { ownRowHeight: true } };
    const again = (await parse(await serialize(workbookOf(own)))).workbook.sheets?.["sheet-1"];
    expect(again?.custom).toEqual({ ownRowHeight: true });
    expect(again?.defaultRowHeight).toBeCloseTo(20, 1);
  });

  it("is a group, with a row that has no cells, and no row or column marked as collapsed", async () => {
    const { workbook } = await opened(grouped);
    const ws = (await savedFile(workbook)).worksheets[0];
    expect([15, 16, 17, 18, 19, 20].map((r) => ws.getRow(r).outlineLevel)).toEqual([0, 1, 2, 1, 1, 0]);
    expect(ws.getRow(19).height).toBeUndefined();
    expect([16, 17, 18].map((r) => ws.getRow(r).hidden)).toEqual([true, true, true]);
    expect([6, 7, 8, 9].map((c) => ws.getColumn(c).outlineLevel)).toEqual([0, 1, 1, 0]);
    expect([16, 17, 18].map((r) => ws.getRow(r).collapsed)).toEqual([false, false, false]);
    expect([7, 8].map((c) => ws.getColumn(c).collapsed)).toEqual([false, false]);
    expect(ws.properties.outlineProperties?.summaryBelow).toBe(false);
  });

  it("is a group whose rows have neither cells nor a height of their own", async () => {
    const wb = await saved({ cellData: {}, rowData: { 6: { custom: { outlineLevel: 7 } } } });
    const ws = wb.worksheets[0];
    expect([ws.getRow(7).outlineLevel, ws.getRow(7).height]).toEqual([7, 18]);
    expect(ws.properties.outlineLevelRow).toBe(7);
  });

  it("is a very hidden sheet while it stays hidden", async () => {
    const custom = { veryHidden: true };
    const wb = await saved({ hidden: 0 }, { hidden: 1, custom }, { hidden: 1 }, { hidden: 0, custom });
    expect(wb.worksheets.map((ws) => ws.state)).toEqual(["visible", "veryHidden", "hidden", "visible"]);
  });
});

describe("the mark beside a closed group", () => {
  const SHEET = "xl/worksheets/sheet1.xml";
  const ROWS = 9;

  // ExcelJS writes the mark by a rule of its own, so it goes into the file afterwards.
  const marked =
    (...tags: string[]) =>
    (xml: string) =>
      tags.reduce(
        (all, tag) => {
          expect(all).toContain(`<${tag}`);
          return all.replace(`<${tag}`, `<${tag} collapsed="1"`);
        },
        xml.replace(/ collapsed="1"/g, ""),
      );

  const oneByOne = (xml: string) =>
    xml.replace(/<col min="(\d+)" max="(\d+)"([^>]*)>/g, (_all, min, max, rest) =>
      Array.from({ length: max - min + 1 }, (_, i) => `<col min="${+min + i}" max="${+min + i}"${rest}>`).join(""),
    );

  function table(ws: ExcelJS.Worksheet, level = 1, hidden = true): void {
    for (let r = 1; r <= ROWS; r++) ws.addRow(["a", "b", "c", "d", "e", "f"]);
    for (const r of [3, 4]) Object.assign(ws.getRow(r), { hidden, outlineLevel: level });
    for (const c of [1, 2, 3, 4, 5, 6]) ws.getColumn(c).width = 12;
    for (const c of [3, 4]) Object.assign(ws.getColumn(c), { hidden, outlineLevel: level });
  }

  async function marksOf(workbook: IWorkbookData): Promise<{ rows: number[]; columns: string[] }> {
    const xml = strFromU8(unzipSync(new Uint8Array(await serialize(workbook)))[SHEET]);
    const tags = [...xml.matchAll(/<(?:row|col) [^>]*collapsed="1"[^>]*>/g)].map(([tag]) => tag);
    const at = (tag: string, name: string) => new RegExp(` ${name}="(\\d+)"`).exec(tag)?.[1] ?? "";
    return {
      rows: tags.filter((tag) => tag.startsWith("<row")).map((tag) => Number(at(tag, "r"))),
      columns: tags.filter((tag) => tag.startsWith("<col")).map((tag) => `${at(tag, "min")}-${at(tag, "max")}`),
    };
  }

  it("is on the same row and column after a save, though the columns beside it are as wide", async () => {
    const { workbook, sheets } = await opened((wb) => table(wb.addWorksheet("S")), {
      [SHEET]: (xml) => marked('row r="5"', 'col min="5" max="5"')(oneByOne(xml)),
    });
    expect(sheets[0].rowData?.[4]).toEqual({ custom: { collapsed: true } });
    expect(sheets[0].columnData?.[4]).toEqual({ w: 84, custom: { collapsed: true } });
    expect(await marksOf(workbook)).toEqual({ rows: [5], columns: ["5-5"] });
  });

  it("is on the other side when the sheet's summary is there, whatever another group does", async () => {
    const { workbook, sheets } = await opened(
      (wb) => {
        const ws = wb.addWorksheet("S", {
          properties: { outlineProperties: { summaryBelow: false, summaryRight: false } },
        });
        table(ws);
        for (const r of [7, 8]) ws.getRow(r).outlineLevel = 1;
      },
      {
        [SHEET]: (xml) => marked('row r="2"', 'row r="6"', 'col min="2" max="2"')(oneByOne(xml)),
      },
    );
    expect(sheets[0].rowData?.[5]?.custom).toEqual({ collapsed: true });
    expect(await marksOf(workbook)).toEqual({ rows: [2], columns: ["2-2"] });
  });

  it("is on no row or column of a group seven levels deep", async () => {
    const { workbook } = await opened((wb) => table(wb.addWorksheet("S"), 7), { [SHEET]: marked('row r="5"') });
    expect(await marksOf(workbook)).toEqual({ rows: [5], columns: [] });
  });

  it("goes when the rows of its group are shown, and stays while one of them is hidden", async () => {
    const { workbook, sheets } = await opened((wb) => table(wb.addWorksheet("S")), { [SHEET]: marked('row r="5"') });
    const rows = sheets[0].rowData ?? {};
    rows[3].hd = 0;
    expect((await marksOf(workbook)).rows).toEqual([5]);
    rows[2].hd = 0;
    expect((await marksOf(workbook)).rows).toEqual([]);
  });

  it("is read past a deeper group in it, and not past the end of its own", async () => {
    const mark = { custom: { collapsed: true } };
    const row = (outlineLevel: number, hd: 0 | 1) => ({ hd, custom: { outlineLevel } });
    const rowData = {
      1: row(1, 1),
      2: row(2, 0),
      3: mark,
      5: row(1, 1),
      7: mark,
      9: row(1, 1),
      10: row(1, 0),
      11: row(1, 0),
    };
    const inner = { custom: { outlineLevel: 1, collapsed: true } };
    expect(await marksOf(workbookOf({ cellData: {}, rowData }))).toMatchObject({ rows: [4] });
    expect(await marksOf(workbookOf({ cellData: {}, rowData: { ...rowData, 12: inner } }))).toMatchObject({
      rows: [4],
    });
  });

  it("is on a row without cells, which gets the height it is shown with, and right after the last column", async () => {
    const { workbook, sheets } = await opened(
      (wb) => {
        const ws = wb.addWorksheet("S");
        ws.getCell("T1").value = "column 20";
        ws.getColumn(20).outlineLevel = 1;
        ws.getColumn(20).hidden = true;
        ws.getColumn(21).width = 12;
        for (const r of [2, 3]) Object.assign(ws.getRow(r), { hidden: true, outlineLevel: 1, height: 20 });
        ws.getRow(4).height = 20;
      },
      {
        [SHEET]: (xml) =>
          marked('row r="4"', 'col min="21" max="21"')(xml.replace(/(<row r="4") ht="20" customHeight="1"/, "$1")),
      },
    );
    expect(sheets[0].columnCount).toBe(20);
    expect(await marksOf(workbook)).toEqual({ rows: [4], columns: ["21-21"] });
    expect((await savedFile(workbook)).worksheets[0].getRow(4).height).toBe(18);
  });
});

describe("a tab's colour, the gridlines and the view", () => {
  function looks(wb: ExcelJS.Workbook): void {
    wb.addWorksheet("Red", { properties: { tabColor: { argb: "FFC81000" } } });
    wb.addWorksheet("Theme", { properties: { tabColor: { theme: 4 } } });
    wb.addWorksheet("Frozen", { views: [{ state: "frozen", xSplit: 1, ySplit: 2, showGridLines: false }] });
    wb.addWorksheet("Small", { views: [{ state: "normal", zoomScale: 80, showRowColHeaders: false }] });
    const pages = { style: "pageBreakPreview", rightToLeft: true, zoomScale: 60, zoomScaleNormal: 120 } as const;
    wb.addWorksheet("Pages", { views: [{ state: "normal", ...pages }] });
    wb.addWorksheet("Nothing");
  }

  it("are in Univer's own fields, and what it has no word for beside them", async () => {
    const { sheets } = await opened(looks);
    expect(sheets.map((sheet) => sheet.tabColor)).toEqual(["#C81000", "#4F81BD", ...Array(4).fill(undefined)]);
    expect(sheets.map((sheet) => sheet.showGridlines)).toEqual([undefined, undefined, 0, ...Array(3).fill(undefined)]);
    expect(sheets.map((sheet) => sheet.custom)).toEqual([
      undefined,
      undefined,
      undefined,
      { view: { zoomScale: 80, showRowColHeaders: false } },
      { view: { zoomScale: 60, zoomScaleNormal: 120, rightToLeft: true, style: "pageBreakPreview" } },
      undefined,
    ]);
  });

  it("opens at its usual size, whatever the file's zoom is", async () => {
    const { sheets } = await opened(looks);
    expect(sheets.map((sheet) => sheet.zoomRatio)).toEqual(Array(6).fill(undefined));
  });

  it("are the same after a save, a theme's colour as its red, green and blue, and the panes as frozen", async () => {
    const { workbook } = await opened(looks);
    const [red, theme, frozen, small, pages, nothing] = (await savedFile(workbook)).worksheets;
    expect([red, theme, frozen].map((ws) => ws.properties.tabColor)).toEqual([
      { argb: "FFC81000" },
      { argb: "FF4F81BD" },
      undefined,
    ]);
    expect(frozen.views[0]).toMatchObject({ state: "frozen", xSplit: 1, ySplit: 2, showGridLines: false });
    expect(small.views[0]).toMatchObject({ zoomScale: 80, showRowColHeaders: false, showGridLines: true });
    expect(pages.views[0]).toMatchObject({
      zoomScale: 60,
      zoomScaleNormal: 120,
      rightToLeft: true,
      style: "pageBreakPreview",
    });
    expect([red, theme, nothing].map((ws) => ws.views ?? [])).toEqual([[], [], []]);
  });

  it("are saved as they were set in the window, but for its zoom", async () => {
    const wb = await saved(
      { cellData: {}, tabColor: "rgb(0, 128, 255)", showGridlines: 0, zoomRatio: 0.5 },
      { cellData: {}, tabColor: "", showGridlines: 1, zoomRatio: 1.5 },
    );
    const [set, unset] = wb.worksheets;
    expect(set.properties.tabColor).toEqual({ argb: "FF0080FF" });
    expect(set.views[0]).toMatchObject({ showGridLines: false, zoomScale: 100 });
    expect(unset.properties.tabColor).toBeUndefined();
    expect(unset.views ?? []).toEqual([]);
  });
});

describe("a sheet's layout, saved", () => {
  it("is the file's own after an opening without an edit", async () => {
    const { workbook } = await opened(tidyTable);
    const wb = await savedFile(workbook);
    const [ws, lists] = wb.worksheets;
    const widths = [1, 2, 3].map((c) => (ws.getColumn(c).width ?? 0) * 7);
    [224, 102.98, 63].forEach((pixels, i) => expect(Math.abs(widths[i] - pixels)).toBeLessThan(1));
    expect(ws.getColumn(4).width).toBeUndefined();
    expect([1, 5, 6].map((c) => ws.getColumn(c).hidden ?? false)).toEqual([false, false, true]);
    expect([1, 2, 3, 5].map((r) => ws.getRow(r).height)).toEqual([undefined, undefined, 40, undefined]);
    expect([3, 5].map((r) => ws.getRow(r).hidden ?? false)).toEqual([false, true]);
    expect(ws.getCell("A1").value).toBe("Household budget");
    expect(ws.getCell("C1").master.address).toBe("A1");
    expect(ws.getCell("D1").isMerged).toBe(false);
    expect(ws.views[0]).toMatchObject({ state: "frozen", xSplit: 1, ySplit: 2 });
    expect([ws.state, lists.state]).toEqual(["visible", "hidden"]);
  });

  it("has a height only for a row that was given one, never for one Univer fitted", async () => {
    const wb = await saved({
      defaultRowHeight: 24,
      rowData: { 0: { ah: 66 }, 1: { h: 48, ia: 0, ah: 24 }, 2: { h: 48, ia: 1, ah: 34 }, 3: { ia: 0 }, 4: { h: 30 } },
      cellData: {},
    });
    const heights = [1, 2, 3, 4, 5].map((r) => wb.worksheets[0].getRow(r).height);
    expect(heights).toEqual([undefined, 36, undefined, 18, undefined]);
  });

  it("hides a row that has no cells", async () => {
    const wb = await saved({ cellData: {}, rowData: { 6: { hd: 1 } } });
    expect(wb.worksheets[0].getRow(7).hidden).toBe(true);
  });

  it("keeps a merged cell's text and each cell's own border", async () => {
    const edge = { bd: { r: { s: 1, cl: { rgb: "#333333" } } } };
    const wb = await saved({
      cellData: { 0: { 0: { v: "title" }, 2: { s: edge } } },
      mergeData: [{ startRow: 0, startColumn: 0, endRow: 0, endColumn: 2 }],
    });
    const ws = wb.worksheets[0];
    expect(ws.getCell("A1").value).toBe("title");
    expect(ws.getCell("B1").master.address).toBe("A1");
    expect(ws.getCell("C1").border.right?.style).toBe("thin");
    expect(ws.getCell("B1").border?.right).toBeUndefined();
  });

  it("freezes every row above the line, also those that were scrolled away when it was drawn", async () => {
    const wb = await saved({ cellData: {}, freeze: { xSplit: 0, startColumn: -1, ySplit: 1, startRow: 4 } });
    expect(wb.worksheets[0].views[0]).toMatchObject({ state: "frozen", xSplit: 0, ySplit: 4 });
  });

  it("has no frozen panes when none are", async () => {
    const wb = await saved({ cellData: {}, freeze: { xSplit: 0, startColumn: -1, ySplit: 0, startRow: -1 } });
    expect(wb.worksheets[0].views?.[0]?.state ?? "normal").toBe("normal");
  });

  it("opens on the first sheet that isn't hidden", async () => {
    const wb = await saved({ cellData: {}, hidden: 1 }, { cellData: {}, hidden: 1 }, { cellData: {}, hidden: 0 });
    expect(wb.views[0].activeTab).toBe(2);
    expect(wb.worksheets.map((ws) => ws.state)).toEqual(["hidden", "hidden", "visible"]);
  });
});
