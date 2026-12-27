import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { IWorkbookData } from "@univerjs/presets";
import { elementsIn, withElement } from "./sheetElements";
import { parse, serialize } from "./xlsxMapping";

const PRINT_OPTIONS = '<printOptions horizontalCentered="1" gridLines="1" gridLinesSet="1"/>';
const MARGINS = '<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.1" footer="0.1"/>';
const SETUP =
  '<pageSetup paperSize="9" fitToHeight="0" orientation="landscape" firstPageNumber="3" useFirstPageNumber="1"/>';
const HEADERS =
  '<headerFooter differentFirst="1"><oddHeader>&amp;L&amp;"Georgia,Bold"Plums &amp;&amp; pears</oddHeader>' +
  "<oddFooter>&amp;CPage &amp;P</oddFooter><firstHeader>&amp;CThe orchard</firstHeader></headerFooter>";
const sheetPart = (n: number) => `xl/worksheets/sheet${n}.xml`;

type Edit = (xml: string) => string;

async function file(fill: (wb: ExcelJS.Workbook) => void, edits: Record<number, Edit> = {}): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  fill(wb);
  const files = unzipSync(new Uint8Array(await wb.xlsx.writeBuffer()));
  for (const [n, edit] of Object.entries(edits)) {
    files[sheetPart(Number(n))] = strToU8(edit(strFromU8(files[sheetPart(Number(n))])));
  }
  return zipSync(files).slice().buffer;
}

async function savedSheet(bytes: ArrayBuffer, n = 1): Promise<string> {
  const { workbook } = await parse(bytes);
  return strFromU8(unzipSync(new Uint8Array(await serialize(workbook as IWorkbookData)))[sheetPart(n)]);
}

const LIBRARYS_OWN = /<printOptions[^>]*>|<pageMargins[^>]*>|<pageSetup [^>]*>|<headerFooter[\s\S]*<\/headerFooter>/g;
const onPaper =
  (...elements: string[]): Edit =>
  (xml) =>
    xml.replace(LIBRARYS_OWN, "").replace("</worksheet>", () => `${elements.join("")}</worksheet>`);
const oneSheet = (wb: ExcelJS.Workbook) => void (wb.addWorksheet("S").getCell("A1").value = "plums");

describe("an element of a sheet", () => {
  const sheet = (...inner: string[]) => `<worksheet><sheetData/>${inner.join("")}</worksheet>`;

  it("takes the place of the one that is there", () => {
    const xml = sheet("<pageMargins left='1'/>", '<pageSetup scale="100"/>', "<rowBreaks><brk/></rowBreaks>");
    expect(withElement(xml, "pageSetup", SETUP)).toBe(
      sheet("<pageMargins left='1'/>", SETUP, "<rowBreaks><brk/></rowBreaks>"),
    );
  });

  it.each([
    ["sheetProtection", ["<mergeCells/>", MARGINS], 0],
    ["printOptions", ["<mergeCells/>", "<hyperlinks><hyperlink/></hyperlinks>", MARGINS, SETUP], 2],
    ["headerFooter", ["<hyperlinks/>", MARGINS, SETUP, "<colBreaks/>", "<drawing/>"], 3],
    ["colBreaks", [MARGINS, "<rowBreaks><brk/></rowBreaks>", "<extLst/>"], 2],
    ["headerFooter", [], 0],
  ])("goes to its place in the format's order: %s among %j", (name, others, at) => {
    const added = `<${name} new="1"/>`;
    expect(withElement(sheet(...others), name, added)).toBe(sheet(...others.toSpliced(at, 0, added)));
  });

  it("keeps a header's own signs, which mean something in a replacement", () => {
    const header = "<headerFooter><oddHeader>$&amp; $1 $'</oddHeader></headerFooter>";
    expect(withElement(sheet("<headerFooter/>"), "headerFooter", header)).toBe(sheet(header));
    expect(withElement(sheet(), "headerFooter", header)).toBe(sheet(header));
  });

  it("is the sheet's own and not one of somebody's saved view", () => {
    const view = `<customSheetViews><customSheetView guid="{1}"><pageMargins left="9"/>${HEADERS}</customSheetView></customSheetViews>`;
    expect(elementsIn(sheet(view, MARGINS), ["pageMargins", "headerFooter"])).toEqual({ pageMargins: MARGINS });
  });

  it("points at no other part and uses no name that the saved sheet doesn't know", () => {
    const printer = `<pageSetup orientation="landscape" xr:uid="{1}" copies="2" r:id="rId1"/>`;
    const header = `<headerFooter><oddHeader xml:space="preserve"> r:id="rId1" </oddHeader></headerFooter>`;
    expect(elementsIn(sheet(printer, header), ["pageSetup", "headerFooter"])).toEqual({
      pageSetup: '<pageSetup orientation="landscape" copies="2"/>',
      headerFooter: header,
    });
  });
});

describe("how a sheet is set up for paper, after a save", () => {
  it("is as the file had it", async () => {
    const xml = await savedSheet(await file(oneSheet, { 1: onPaper(PRINT_OPTIONS, MARGINS, SETUP, HEADERS) }));
    expect(xml).toContain(PRINT_OPTIONS + MARGINS + SETUP + HEADERS);
    expect(xml.match(/<(?:printOptions|pageMargins|pageSetup|headerFooter)\b/g)).toHaveLength(4);
  });

  it("is beside the sheet's links, in the format's order", async () => {
    const linked = (wb: ExcelJS.Workbook) => {
      const words = { text: "plums", hyperlink: "https://example.test/" };
      wb.addWorksheet("S").getCell("A1").value = words;
    };
    const xml = await savedSheet(await file(linked, { 1: onPaper(PRINT_OPTIONS, MARGINS, SETUP, HEADERS) }));
    expect(xml).toContain(`</hyperlinks>${PRINT_OPTIONS}${MARGINS}${SETUP}${HEADERS}`);
  });

  it.each(["1", "true"])('fits the pages that the file says when it says fitToPage="%s"', async (said) => {
    const fit: Edit = (xml) =>
      onPaper(SETUP)(xml.replace("<dimension", `<sheetPr><pageSetUpPr fitToPage="${said}"/></sheetPr><dimension`));
    const xml = await savedSheet(await file(oneSheet, { 1: fit }));
    expect(xml).toContain('<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
    expect(xml).toContain(SETUP);
  });

  it("has the fit after the side of the summaries, as the format wants it", async () => {
    const grouped = (wb: ExcelJS.Workbook) => {
      const properties = { outlineProperties: { summaryBelow: false, summaryRight: true } };
      wb.addWorksheet("S", { properties }).addRow(["plums"]);
    };
    const fit: Edit = (xml) => onPaper()(xml.replace("</sheetPr>", '<pageSetUpPr fitToPage="1"/></sheetPr>'));
    const xml = await savedSheet(await file(grouped, { 1: fit }));
    expect(xml).toMatch(/<sheetPr><outlinePr [^>]*\/><pageSetUpPr fitToPage="1"\/><\/sheetPr>/);
  });

  it("is nothing to keep when the sheet has only what every saved sheet gets", async () => {
    const { workbook } = await parse(await file(oneSheet));
    expect(Object.values(workbook.sheets ?? {}).map((sheet) => sheet.custom)).toEqual([undefined]);
  });

  it("is each sheet's own: one that says nothing has no first page number and the margins it gets today", async () => {
    const bytes = await file(
      (wb) => {
        oneSheet(wb);
        wb.addWorksheet("Plain").getCell("A1").value = "pears";
      },
      { 1: onPaper(MARGINS, SETUP), 2: onPaper() },
    );
    const plain = await savedSheet(bytes, 2);
    expect(plain).not.toContain("irstPageNumber");
    expect(plain).toContain('<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>');
  });
});
