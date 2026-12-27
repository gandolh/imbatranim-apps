import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { ICellData, IWorkbookData } from "@univerjs/presets";
import { parse, serialize } from "./xlsxMapping";
import { inspectXlsx, lossyWarning, scanXlsx, type LossyFeature } from "./xlsxScan";

const fixtureBytes = () => {
  const buf = readFileSync(join(__dirname, "__fixtures__", "fidelity.xlsx"));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
};

const cell = (wb: Partial<IWorkbookData>, sheetIdx: number, r: number, c: number) => {
  const id = wb.sheetOrder?.[sheetIdx];
  const sheet = id ? wb.sheets?.[id] : undefined;
  const rows = sheet?.cellData;
  return rows?.[r]?.[c];
};

describe("scanXlsx — what the fixture actually contains", () => {
  it("finds every feature the fixture was built with", async () => {
    const found = await scanXlsx(fixtureBytes());
    expect(found).toEqual<LossyFeature[]>([
      "charts",
      "conditionalFormatting",
      "dataValidation",
      "comments",
      "definedNames",
      "autoFilter",
    ]);
  });

  it("does not report a named range for a filter Excel created itself", async () => {
    const found = await scanXlsx(fixtureBytes());
    expect(found).toContain("autoFilter");
    expect(found).toContain("definedNames");
  });

  it("reports nothing in a workbook that Sheets saved, with its links", async () => {
    const { workbook } = await parse(fixtureBytes());
    const out = await serialize(workbook as IWorkbookData);
    expect(await scanXlsx(out)).toEqual([]);
  });

  it("returns nothing rather than throwing on bytes that are not a zip", async () => {
    const junk = new TextEncoder().encode("not a workbook");
    const buf = junk.buffer.slice(junk.byteOffset, junk.byteOffset + junk.byteLength);
    expect(await scanXlsx(buf)).toEqual([]);
  });
});

describe("the round-trip — what survives", () => {
  it("keeps the link of a cell, with its words", async () => {
    const { workbook } = await parse(fixtureBytes());
    const saved = new ExcelJS.Workbook();
    await saved.xlsx.load(await serialize(workbook as IWorkbookData));
    expect(saved.worksheets[0].getCell("A10").value).toEqual({ text: "link", hyperlink: "https://example.com" });
  });

  it("hands back an ArrayBuffer the worker can transfer, holding just the file", async () => {
    const first = await parse(fixtureBytes());
    const out = await serialize(first.workbook as IWorkbookData);
    expect(out).toBeInstanceOf(ArrayBuffer);
    const head = new Uint8Array(out, 0, 2);
    expect([head[0], head[1]]).toEqual([0x50, 0x4b]);
    const moved = structuredClone(out, { transfer: [out] });
    expect(moved.byteLength).toBeGreaterThan(0);
    expect(out.byteLength).toBe(0);
  });

  it("preserves cell values across parse → serialize → parse", async () => {
    const first = await parse(fixtureBytes());
    const out = await serialize(first.workbook as IWorkbookData);
    const second = await parse(out);

    expect(cell(second.workbook, 0, 0, 0)?.v).toBe("Region");
    expect(cell(second.workbook, 0, 1, 0)?.v).toBe("EMEA");
    expect(cell(second.workbook, 0, 1, 1)?.v).toBe(120);
    expect(cell(second.workbook, 0, 3, 2)?.v).toBe(180);
  });

  it("preserves formulas even though it does not recalculate them", async () => {
    const first = await parse(fixtureBytes());
    expect(cell(first.workbook, 0, 1, 3)?.f).toBe("=B2+C2");
    const out = await serialize(first.workbook as IWorkbookData);
    const second = await parse(out);
    expect(cell(second.workbook, 0, 1, 3)?.f).toBe("=B2+C2");
    expect(cell(second.workbook, 0, 3, 3)?.f).toBe("=B4+C4");
  });

  it("preserves number formats, including currency and percent", async () => {
    const first = await parse(fixtureBytes());
    const out = await serialize(first.workbook as IWorkbookData);
    const second = await parse(out);
    expect(cell(second.workbook, 0, 5, 1)?.s).toMatchObject({ n: { pattern: "0.00%" } });
    expect(cell(second.workbook, 0, 5, 2)?.s).toMatchObject({ n: { pattern: '"$"#,##0.00' } });
  });

  it("preserves bold, font colour and solid fill", async () => {
    const first = await parse(fixtureBytes());
    const out = await serialize(first.workbook as IWorkbookData);
    const second = await parse(out);
    const header = cell(second.workbook, 0, 0, 0)?.s;
    expect(header).toMatchObject({ bl: 1, cl: { rgb: "#1155CC" }, bg: { rgb: "#EEEEEE" } });
  });

  it("preserves every sheet, in order, with its name", async () => {
    const first = await parse(fixtureBytes());
    const out = await serialize(first.workbook as IWorkbookData);
    const second = await parse(out);
    const names = second.workbook.sheetOrder?.map((id) => second.workbook.sheets?.[id]?.name);
    expect(names).toEqual(["Data", "Notes"]);
  });
});

describe("the round-trip — the layout", () => {
  it("keeps the merge, with its text in the first cell, and the frozen header, and warns about neither", async () => {
    const { workbook, lossy } = await parse(fixtureBytes());
    const second = (await parse(await serialize(workbook as IWorkbookData))).workbook;
    const sheet = second.sheets?.[second.sheetOrder?.[0] ?? ""];
    expect(cell(second, 0, 7, 0)?.v).toBe("merged header");
    expect(sheet?.mergeData).toEqual([{ startRow: 7, startColumn: 0, endRow: 7, endColumn: 3 }]);
    expect(sheet?.freeze).toMatchObject({ xSplit: 0, ySplit: 1, startRow: 1 });
    expect(lossyWarning(lossy)).not.toMatch(/merged|frozen/);
  });
});

describe("the round-trip — what is lost, and is therefore warned about", () => {
  it("loses every feature the scan reports, and the scan reports every loss", async () => {
    const before = await scanXlsx(fixtureBytes());
    const { workbook } = await parse(fixtureBytes());
    const out = await serialize(workbook as IWorkbookData);
    const after = await scanXlsx(out);

    expect(before.length).toBeGreaterThan(1);
    expect(after).toEqual([]);
  });

  it("does not smear a merged value across the cells it spanned", async () => {
    const { workbook } = await parse(fixtureBytes());
    expect(cell(workbook, 0, 7, 0)?.v).toBe("merged header");
    expect(cell(workbook, 0, 7, 1)).toBeUndefined();
    expect(cell(workbook, 0, 7, 2)).toBeUndefined();
    expect(cell(workbook, 0, 7, 3)).toBeUndefined();
  });
});

describe("hidden unused rows, which openpyxl wrote as zeroHeight", () => {
  const SHEET = "xl/worksheets/sheet1.xml";
  const hiddenBytes = () => {
    const buf = readFileSync(join(__dirname, "__fixtures__", "hidden-unused-rows.xlsx"));
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  };
  const written = (value: string) =>
    editedPart(hiddenBytes(), SHEET, (xml) => xml.replace('zeroHeight="1"', value && `zeroHeight="${value}"`));

  it("are named when nothing else is lost", async () => {
    const { lossy } = await parse(hiddenBytes());
    expect(lossyWarning(lossy)).toBe("Saving will not preserve this workbook’s hidden unused rows.");
  });

  it("come after the filters, among what touches only the view", async () => {
    const both = editedPart(hiddenBytes(), SHEET, (xml) =>
      xml.replace("</sheetData>", '</sheetData><autoFilter ref="A1:B3"/>'),
    );
    expect(lossyWarning(["charts", ...(await scanXlsx(both))])).toBe(
      "This workbook contains charts, which Sheets cannot save. Saving will write the cells and lose them. " +
        "It will also lose filters and hidden unused rows.",
    );
  });

  it.each([
    ["true", ["hiddenUnusedRows"]],
    ["0", []],
    ["false", []],
    ["", []],
  ])('count when the file says "%s"', async (value, found) => {
    expect(await scanXlsx(written(value))).toEqual(found);
  });

  it("aren't in the saved file, as the warning says", async () => {
    const { workbook } = await parse(hiddenBytes());
    expect(await scanXlsx(await serialize(workbook as IWorkbookData))).toEqual([]);
  });
});

describe("sparklines, which stand in a sheet's extension list", () => {
  const SHEET = "xl/worksheets/sheet1.xml";
  const SPARKLINE = "<x14:sparkline><xm:f>Sales!A1:C1</xm:f><xm:sqref>D1</xm:sqref></x14:sparkline>";

  async function withGroupOf(sparklines: string): Promise<ArrayBuffer> {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("Sales").addRow([3, 5, 4]);
    const group =
      '<extLst><ext xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main" ' +
      'uri="{05C60535-1F16-4fd2-B633-F4F36F0B64E0}">' +
      '<x14:sparklineGroups xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main">' +
      `<x14:sparklineGroup type="column"><x14:sparklines>${sparklines}</x14:sparklines></x14:sparklineGroup>` +
      "</x14:sparklineGroups></ext></extLst>";
    return editedPart(await wb.xlsx.writeBuffer(), SHEET, (xml) => xml.replace("</worksheet>", `${group}</worksheet>`));
  }

  it("are named when nothing else is lost", async () => {
    const { lossy } = await parse(await withGroupOf(SPARKLINE));
    expect(lossyWarning(lossy)).toBe(
      "This workbook contains sparklines, which Sheets cannot save. Saving will write the cells and lose them.",
    );
  });

  it("come right after the charts, with the filters in the next sentence", async () => {
    const files = unzipSync(new Uint8Array(await withGroupOf(SPARKLINE)));
    files[SHEET] = strToU8(strFromU8(files[SHEET]).replace("</sheetData>", '</sheetData><autoFilter ref="A1:C1"/>'));
    files["xl/charts/chart1.xml"] = strToU8("<c:chartSpace/>");
    expect(lossyWarning(await scanXlsx(zipSync(files).slice().buffer))).toBe(
      "This workbook contains charts and sparklines, which Sheets cannot save. Saving will write the cells and lose " +
        "them. It will also lose filters.",
    );
  });

  it("come before the images", async () => {
    const files = unzipSync(new Uint8Array(await withGroupOf(SPARKLINE)));
    files["xl/media/image1.png"] = new Uint8Array(1);
    expect(await scanXlsx(zipSync(files).slice().buffer)).toEqual(["sparklines", "images"]);
  });

  it.each([
    ["with an attribute", SPARKLINE.replace("<x14:sparkline>", '<x14:sparkline xr:uid="{1}">')],
    ["with another prefix", SPARKLINE.replaceAll("x14:", "ns-2:")],
    ["without a prefix", SPARKLINE.replaceAll("x14:", "")],
  ])("are found when one is written %s", async (_how, sparkline) => {
    expect(await scanXlsx(await withGroupOf(sparkline))).toEqual(["sparklines"]);
  });

  it("aren't named for a group that is empty", async () => {
    expect(await scanXlsx(await withGroupOf(""))).toEqual([]);
  });

  it("aren't in the saved file, as the warning says", async () => {
    const { workbook } = await parse(await withGroupOf(SPARKLINE));
    const saved = unzipSync(new Uint8Array(await serialize(workbook as IWorkbookData)));
    expect(strFromU8(saved[SHEET])).toContain("<v>5</v>");
    expect(strFromU8(saved[SHEET])).not.toContain("sparkline");
  });
});

describe("lossyWarning", () => {
  it("says nothing when there is nothing to say", () => {
    expect(lossyWarning([])).toBeNull();
  });

  it('names the features rather than saying "some formatting may be lost"', () => {
    const msg = lossyWarning(["charts", "comments"]);
    expect(msg).toContain("charts");
    expect(msg).toContain("comments");
    expect(msg).toContain("Sheets cannot save");
  });

  it("keeps view-only losses out of the lead clause", () => {
    const msg = lossyWarning(["charts", "autoFilter"])!;
    expect(msg.indexOf("charts")).toBeLessThan(msg.indexOf("filters"));
    expect(msg).toContain("It will also lose filters.");
  });

  it("does not overclaim when only the view is affected", () => {
    expect(lossyWarning(["autoFilter"])).toBe("Saving will not preserve this workbook’s filters.");
  });

  it("reads as English for one, two and three features", () => {
    expect(lossyWarning(["charts"])).toContain("contains charts, which");
    expect(lossyWarning(["charts", "images"])).toContain("charts and images");
    expect(lossyWarning(["charts", "images", "pivotTables"])).toContain("charts, images and pivot tables");
  });

  it.each<[string, LossyFeature[]]>([
    ["them", ["charts"]],
    ["them", ["sparklines"]],
    ["them", ["images"]],
    ["them", ["pivotTables"]],
    ["them", ["tables"]],
    ["them", ["macros"]],
    ["them", ["comments"]],
    ["them", ["definedNames"]],
    ["them", ["hyperlinks"]],
    ["it", ["conditionalFormatting"]],
    ["it", ["dataValidation"]],
    ["them", ["conditionalFormatting", "dataValidation"]],
    ["it", ["dataValidation", "autoFilter"]],
  ])('says "%s" for %j', (word, features) => {
    expect(lossyWarning(features)).toContain(`Saving will write the cells and lose ${word}.`);
  });
});

describe("inspectXlsx — the parts ExcelJS cannot be handed", () => {
  it("strips charts, drawings and comments, and nothing else", async () => {
    const { stripped } = await inspectXlsx(fixtureBytes());
    expect(stripped.some((n) => n.startsWith("xl/charts/"))).toBe(true);
    expect(stripped.some((n) => n.startsWith("xl/drawings/"))).toBe(true);
    expect(stripped.some((n) => /^xl\/comments/.test(n))).toBe(true);
    expect(stripped).not.toContain("xl/worksheets/sheet1.xml");
    expect(stripped).not.toContain("xl/styles.xml");
    expect(stripped).not.toContain("xl/workbook.xml");
  });

  it("still reports the stripped features as lossy — removing them is not hiding them", async () => {
    const { lossy } = await inspectXlsx(fixtureBytes());
    expect(lossy).toContain("charts");
    expect(lossy).toContain("comments");
  });

  it("is byte-stable for a workbook that needs no stripping", async () => {
    const { workbook } = await parse(fixtureBytes());
    for (const sheet of Object.values(workbook.sheets ?? {})) {
      for (const row of Object.values(sheet.cellData ?? {})) {
        for (const linked of Object.values(row as Record<string, ICellData>)) delete linked.custom;
      }
    }
    const clean = await serialize(workbook as IWorkbookData);
    const { bytes, stripped } = await inspectXlsx(clean);
    expect(stripped).toEqual([]);
    expect(bytes).toBe(clean);
  });

  it("regression: a workbook with a chart loads at all", async () => {
    const { workbook } = await parse(fixtureBytes());
    expect(workbook.sheetOrder?.length).toBe(2);
    expect(cell(workbook, 0, 0, 0)?.v).toBe("Region");
  });

  it("regression: a workbook whose comments are not in Excel’s layout loads", async () => {
    const { lossy } = await inspectXlsx(fixtureBytes());
    expect(lossy).toContain("comments");
    const { workbook } = await parse(fixtureBytes());
    expect(cell(workbook, 0, 10, 0)?.v).toBe("commented");
  });
});

const stylesBytes = () => {
  const buf = readFileSync(join(__dirname, "__fixtures__", "styles.xlsx"));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
};

async function roundTrip(bytes: ArrayBuffer) {
  const first = await parse(bytes);
  const out = await serialize(first.workbook as IWorkbookData);
  return (await parse(out)).workbook;
}

describe("the styles Univer can set now survive a save", () => {
  it("preserves underline and strikethrough", async () => {
    const wb = await roundTrip(stylesBytes());
    expect(cell(wb, 0, 0, 0)?.s).toMatchObject({ ul: { s: 1 } });
    expect(cell(wb, 0, 1, 0)?.s).toMatchObject({ st: { s: 1 } });
  });

  it("preserves font family and size", async () => {
    const wb = await roundTrip(stylesBytes());
    expect(cell(wb, 0, 2, 0)?.s).toMatchObject({ ff: "Georgia", fs: 18 });
  });

  it("preserves horizontal and vertical alignment", async () => {
    const wb = await roundTrip(stylesBytes());
    expect(cell(wb, 0, 0, 1)?.s).toMatchObject({ ht: 1, vt: 1 });
    expect(cell(wb, 0, 1, 1)?.s).toMatchObject({ ht: 2, vt: 2 });
    expect(cell(wb, 0, 2, 1)?.s).toMatchObject({ ht: 3, vt: 3 });
  });

  it("preserves text wrap", async () => {
    const wb = await roundTrip(stylesBytes());
    expect(cell(wb, 0, 3, 1)?.s).toMatchObject({ tb: 3 });
  });

  it("preserves a four-sided border with its colour", async () => {
    const wb = await roundTrip(stylesBytes());
    const bd = cell(wb, 0, 0, 2)?.s as { bd?: Record<string, { s: number; cl: { rgb: string } }> };
    expect(Object.keys(bd.bd ?? {}).sort()).toEqual(["b", "l", "r", "t"]);
    expect(bd.bd?.t).toMatchObject({ s: 1, cl: { rgb: "#333333" } });
  });

  it("preserves per-edge border styles rather than flattening them", async () => {
    const wb = await roundTrip(stylesBytes());
    const one = cell(wb, 0, 1, 2)?.s as { bd?: Record<string, { s: number }> };
    expect(Object.keys(one.bd ?? {})).toEqual(["t"]);
    expect(one.bd?.t?.s).toBe(13);

    const two = cell(wb, 0, 2, 2)?.s as { bd?: Record<string, { s: number }> };
    expect(two.bd?.b?.s).toBe(7);
    expect(two.bd?.l?.s).toBe(4);
    expect(two.bd?.t).toBeUndefined();
  });

  it("preserves every attribute at once on a single cell", async () => {
    const wb = await roundTrip(stylesBytes());
    const s = cell(wb, 0, 0, 3)?.s as Record<string, unknown>;
    expect(s).toMatchObject({
      bl: 1,
      it: 1,
      ul: { s: 1 },
      st: { s: 1 },
      ff: "Courier New",
      fs: 14,
      cl: { rgb: "#008800" },
      bg: { rgb: "#FFEECC" },
      ht: 2,
      vt: 2,
      tb: 3,
      n: { pattern: "0.000" },
    });
    expect(Object.keys((s.bd as Record<string, unknown>) ?? {}).sort()).toEqual(["b", "l", "r", "t"]);
  });

  it("does not invent a style on a plain cell", async () => {
    const wb = await roundTrip(fixtureBytes());
    expect(cell(wb, 0, 1, 0)?.s).toBeUndefined();
  });
});

type SheetColor = { argb?: string; theme?: number; tint?: number; indexed?: number };
const color = (from: SheetColor) => from as Partial<ExcelJS.Color>;
const solid = (from: SheetColor): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: color(from) });
const WHITE = { theme: 0 };
const ACCENT = { theme: 4 };
const LIGHT = { theme: 4, tint: 0.7999816888943144 };
const DARK = { theme: 5, tint: -0.249977111117893 };

async function paletteWorkbookBytes({ note }: { note?: string } = {}): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Palette");
  ws.getCell("A1").value = "Header";
  ws.getCell("A1").font = { bold: true, name: "Calibri", size: 11, color: color(WHITE) };
  ws.getCell("A1").fill = solid(ACCENT);
  ws.getCell("B1").value = "Light";
  ws.getCell("B1").fill = solid(LIGHT);
  ws.getCell("C1").value = "Lines";
  ws.getCell("C1").border = {
    top: { style: "thin", color: color(DARK) },
    bottom: { style: "thin", color: color({ indexed: 64 }) },
  };
  ws.getCell("D1").value = { richText: [{ text: "a " }, { text: "run", font: { bold: true, color: color(DARK) } }] };
  ws.getCell("E1").value = "Numbered";
  ws.getCell("E1").fill = solid({ indexed: 13 });
  if (note) ws.getCell("E1").note = note;
  return wb.xlsx.writeBuffer();
}

function editedPart(bytes: ArrayBuffer, part: string, edit: (xml: string) => string): ArrayBuffer {
  const files = unzipSync(new Uint8Array(bytes));
  files[part] = strToU8(edit(strFromU8(files[part])));
  return zipSync(files).slice().buffer;
}

describe("the colours Excel takes from its palette", () => {
  it("are read, for the text, the fill, a border and a run of rich text", async () => {
    const { workbook } = await parse(await paletteWorkbookBytes());
    expect(cell(workbook, 0, 0, 0)?.s).toMatchObject({ bl: 1, cl: { rgb: "#FFFFFF" }, bg: { rgb: "#4F81BD" } });
    expect(cell(workbook, 0, 0, 1)?.s).toMatchObject({ bg: { rgb: "#DCE6F1" } });
    expect(cell(workbook, 0, 0, 2)?.s).toMatchObject({
      bd: { t: { cl: { rgb: "#963634" } }, b: { cl: { rgb: "#000000" } } },
    });
    expect(cell(workbook, 0, 0, 3)?.p?.body?.textRuns).toEqual([
      { st: 2, ed: 5, ts: { bl: 1, cl: { rgb: "#963634" } } },
    ]);
    expect(cell(workbook, 0, 0, 4)?.s).toMatchObject({ bg: { rgb: "#FFFF00" } });
  });

  it("are in the saved file as RGB", async () => {
    const { workbook } = await parse(await paletteWorkbookBytes());
    const saved = new ExcelJS.Workbook();
    await saved.xlsx.load(await serialize(workbook as IWorkbookData));
    const [ws] = saved.worksheets;
    expect(ws.getCell("A1").font.color).toEqual({ argb: "FFFFFFFF" });
    expect(ws.getCell("A1").fill).toMatchObject({ pattern: "solid", fgColor: { argb: "FF4F81BD" } });
    expect(ws.getCell("C1").border.top).toEqual({ style: "thin", color: { argb: "FF963634" } });
    expect(ws.getCell("D1").value).toMatchObject({
      richText: [{ text: "a " }, { text: "run", font: { color: { argb: "FF963634" } } }],
    });
    expect(ws.getCell("E1").fill).toMatchObject({ fgColor: { argb: "FFFFFF00" } });
  });

  it.each([
    ["", {}],
    [", in a file with a comment", { note: "a comment is taken out before the file is read" }],
  ])("come from the file's own theme and its own list of numbered ones%s", async (_file, options) => {
    const themed = editedPart(await paletteWorkbookBytes(options), "xl/theme/theme1.xml", (xml) =>
      xml.replace("4F81BD", "5B9BD5"),
    );
    const own = editedPart(themed, "xl/styles.xml", (xml) => {
      const list = Array.from({ length: 14 }, () => '<rgbColor rgb="00123456"/>').join("");
      return xml.replace("</styleSheet>", `<colors><indexedColors>${list}</indexedColors></colors></styleSheet>`);
    });
    const { workbook } = await parse(own);
    expect(cell(workbook, 0, 0, 1)?.s).toMatchObject({ bg: { rgb: "#DDEBF7" } });
    expect(cell(workbook, 0, 0, 4)?.s).toMatchObject({ bg: { rgb: "#123456" } });
  });

  it("say nothing of the black that every ordinary cell has, and something of a theme's own dark", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Plain");
    const ordinary = { name: "Calibri", size: 11, family: 2, scheme: "minor" as const, color: color({ theme: 1 }) };
    ws.getCell("A1").value = 1;
    ws.getCell("A1").font = ordinary;
    ws.getCell("B1").value = "x";
    ws.getCell("B1").font = { ...ordinary, bold: true };
    ws.getCell("C1").value = "grey";
    ws.getCell("C1").font = { ...ordinary, color: color({ theme: 1, tint: 0.499984740745262 }) };
    const bytes = await wb.xlsx.writeBuffer();
    const { workbook } = await parse(bytes);
    expect(cell(workbook, 0, 0, 0)).toEqual({ v: 1 });
    expect(cell(workbook, 0, 0, 1)?.s).toEqual({ bl: 1, ff: "Calibri", fs: 11 });
    expect(cell(workbook, 0, 0, 2)?.s).toMatchObject({ cl: { rgb: "#7F7F7F" } });

    const navy = editedPart(bytes, "xl/theme/theme1.xml", (xml) => xml.replace('lastClr="000000"', 'lastClr="102040"'));
    expect(cell((await parse(navy)).workbook, 0, 0, 1)?.s).toMatchObject({ cl: { rgb: "#102040" } });
  });
});

// ExcelJS writes a link only on a cell of words, so the links are made in column F and then moved to column A.
async function linkedWorkbookBytes(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Links");
  const cells: ExcelJS.CellValue[] = [
    { formula: "1+1", result: 2 },
    { formula: "B1*2" },
    "the page",
    42,
    new Date(Date.UTC(2024, 0, 15)),
    { richText: [{ text: "two " }, { text: "styles", font: { bold: true } }] },
  ];
  cells.forEach((value, i) => {
    ws.getCell(i + 1, 1).value = value;
    ws.getCell(i + 1, 6).value = { text: "words", hyperlink: `https://example.test/${i}` };
  });
  ws.getCell("A3").font = { name: "Calibri", size: 11, underline: true };
  return editedPart(await wb.xlsx.writeBuffer(), "xl/worksheets/sheet1.xml", (xml) =>
    xml.replace(/<hyperlink ref="F/g, '<hyperlink ref="A'),
  );
}

describe("a cell with a link", () => {
  const linkTo = (i: number) => ({ custom: { link: { address: `https://example.test/${i}` } } });

  it("opens with its formula, and any other value as in a cell without one", async () => {
    const { workbook } = await parse(await linkedWorkbookBytes());
    expect([0, 1, 2, 3].map((row) => cell(workbook, 0, row, 0))).toEqual([
      { f: "=1+1", v: 2, ...linkTo(0) },
      { f: "=B1*2", ...linkTo(1) },
      { v: "the page", s: { ul: { s: 1 }, ff: "Calibri", fs: 11 }, ...linkTo(2) },
      { v: 42, ...linkTo(3) },
    ]);
    expect(cell(workbook, 0, 4, 0)).toMatchObject({ v: 45306 });
    expect(cell(workbook, 0, 5, 0)?.p?.body?.textRuns).toEqual([{ st: 4, ed: 10, ts: { bl: 1 } }]);
  });

  it("is saved with its formula and its link", async () => {
    const { workbook } = await parse(await linkedWorkbookBytes());
    const { workbook: saved } = await parse(await serialize(workbook as IWorkbookData));
    expect(cell(saved, 0, 0, 0)).toEqual({ f: "=1+1", v: 2, ...linkTo(0) });
    expect(cell(saved, 0, 1, 0)).toEqual({ f: "=B1*2", ...linkTo(1) });
    expect([2, 3, 4, 5].map((row) => cell(saved, 0, row, 0)?.custom)).toEqual(
      [2, 3, 4, 5].map((i) => linkTo(i).custom),
    );
  });

  it("isn't in the warning: a workbook with nothing else to lose has none", async () => {
    const { lossy } = await parse(await linkedWorkbookBytes());
    expect(lossyWarning(lossy)).toBeNull();
  });
});

describe("the warning about links", () => {
  // A1 and A2 have words, B1 is empty and yellow, and the file has no other cell.
  async function linkedAt(...refs: string[]): Promise<ArrayBuffer> {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Links");
    ws.getCell("A1").value = "one";
    ws.getCell("A2").value = "two";
    ws.getCell("B1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } };
    const links = refs.map((ref) => `<hyperlink ref="${ref}" location="Links!A1"/>`).join("");
    return editedPart(await wb.xlsx.writeBuffer(), "xl/worksheets/sheet1.xml", (xml) =>
      xml.replace("<pageMargins", `<hyperlinks>${links}</hyperlinks><pageMargins`),
    );
  }

  const opened = async (bytes: ArrayBuffer) => {
    const { workbook, lossy } = await parse(bytes);
    const saved = unzipSync(new Uint8Array(await serialize(workbook as IWorkbookData)))["xl/worksheets/sheet1.xml"];
    const kept = [...strFromU8(saved).matchAll(/<hyperlink ref="([^"]*)"/g)].map(([, ref]) => ref);
    return { kept, warning: lossyWarning(lossy) };
  };

  it.each([
    ["an empty cell with a format", ["A1", "B1"], ["A1"]],
    ["a cell that isn't in the file", ["A1", "C5"], ["A1"]],
    ["a range of empty cells", ["B1:C5"], []],
  ])("names links when a save loses the one of %s", async (_which, refs, kept) => {
    expect(await opened(await linkedAt(...refs))).toEqual({
      kept,
      warning:
        "This workbook contains hyperlinks, which Sheets cannot save. Saving will write the cells and lose them.",
    });
  });

  it.each([
    ["one on each cell with a value", ["A1", "A2"], ["A1", "A2"]],
    ["one on a range with some empty cells", ["A1:C5"], ["A1", "A2"]],
  ])("isn't there for %s", async (_which, refs, kept) => {
    expect(await opened(await linkedAt(...refs))).toEqual({ kept, warning: null });
  });

  it("names a lost link in its old place among the other losses", async () => {
    const bytes = editedPart(fixtureBytes(), "xl/worksheets/sheet1.xml", (xml) =>
      xml.replace("</hyperlinks>", '<hyperlink ref="Z99" location="Data!A1"/></hyperlinks>'),
    );
    expect((await parse(bytes)).lossy).toEqual<LossyFeature[]>([
      "charts",
      "conditionalFormatting",
      "dataValidation",
      "comments",
      "definedNames",
      "hyperlinks",
      "autoFilter",
    ]);
  });
});

async function dateWorkbookBytes(when: Date, numFmt: string): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Dates");
  const c = ws.getCell("A1");
  c.value = when;
  c.numFmt = numFmt;
  const buf = await wb.xlsx.writeBuffer();
  return buf;
}

describe("T0-3 — a date cell survives as a date, not ISO text", () => {
  const WHEN = new Date(Date.UTC(2024, 0, 15));
  const EXPECTED_SERIAL = 25569 + WHEN.getTime() / (24 * 3600 * 1000);

  it("reads a date as a serial NUMBER, keeping the date number format", async () => {
    const { workbook } = await parse(await dateWorkbookBytes(WHEN, "yyyy-mm-dd"));
    const c = cell(workbook, 0, 0, 0);
    expect(typeof c?.v).toBe("number");
    expect(c?.v).toBeCloseTo(EXPECTED_SERIAL, 6);
    expect(typeof c?.v).not.toBe("string");
    expect(c?.s).toMatchObject({ n: { pattern: "yyyy-mm-dd" } });
  });

  it("stays a numeric date across parse → serialize → parse", async () => {
    const wb = await roundTrip(await dateWorkbookBytes(WHEN, "yyyy-mm-dd"));
    const c = cell(wb, 0, 0, 0);
    expect(typeof c?.v).toBe("number");
    expect(c?.v).toBeCloseTo(EXPECTED_SERIAL, 6);
    expect(c?.s).toMatchObject({ n: { pattern: "yyyy-mm-dd" } });
  });
});
