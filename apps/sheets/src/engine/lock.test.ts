import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { IWorkbookData } from "@univerjs/presets";
import { parse, serialize } from "./xlsxMapping";

const SHEET = "xl/worksheets/sheet1.xml";
const WORKBOOK = "xl/workbook.xml";
const STYLES = "xl/styles.xml";
type Edits = Record<string, (xml: string) => string>;

async function file(fill: (ws: ExcelJS.Worksheet) => void | Promise<void>, edits: Edits = {}): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Form");
  ws.getCell("A1").value = "name";
  await fill(ws);
  const files = unzipSync(new Uint8Array(await wb.xlsx.writeBuffer()));
  for (const [part, edit] of Object.entries(edits)) files[part] = strToU8(edit(strFromU8(files[part])));
  return zipSync(files).slice().buffer;
}

const opened = async (bytes: ArrayBuffer) => (await parse(bytes)).workbook as IWorkbookData;
const nothing = () => {};
const afterCells = (xml: string) => (sheet: string) => sheet.replace("</sheetData>", `</sheetData>${xml}`);

async function saved(workbook: IWorkbookData) {
  const bytes = await serialize(workbook);
  const files = unzipSync(new Uint8Array(bytes));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes);
  return { sheet: strFromU8(files[SHEET]), workbook: strFromU8(files[WORKBOOK]), ws: wb.worksheets[0] };
}

describe("a sheet's lock, after a save", () => {
  it.each([
    [
      "the older kind of password",
      '<sheetProtection password="CC1A" sheet="1" objects="1" scenarios="1" formatCells="0"/>',
    ],
    ["no password, said with a word", '<sheetProtection sheet="true" selectLockedCells="true" sort="false"/>'],
    [
      "the newer kind of password",
      '<sheetProtection algorithmName="SHA-512" hashValue="q+w/e==" saltValue="AbC=" spinCount="100000" sheet="1"/>',
    ],
  ])("is as it stands in the file, before the merged cells: %s", async (_name, lock) => {
    const { sheet } = await saved(
      await opened(await file((ws) => ws.mergeCells("A3:B3"), { [SHEET]: afterCells(lock) })),
    );
    expect(sheet).toContain(`</sheetData>${lock}<mergeCells`);
  });

  it("is none for a sheet that had none, nor for the workbook", async () => {
    const { sheet, workbook } = await saved(
      await opened(
        await file(nothing, { [WORKBOOK]: (xml) => xml.replace("<sheets>", "<workbookProtection/><sheets>") }),
      ),
    );
    expect(sheet + workbook).not.toMatch(/Protection|protectedRange/);
  });

  it("is the workbook's own too, in its place before the sheets", async () => {
    const lock = '<workbookProtection workbookPassword="CC1A" lockStructure="1"/>';
    const book = await opened(await file(nothing, { [WORKBOOK]: (xml) => xml.replace("<sheets>", `${lock}<sheets>`) }));
    expect((await saved(book)).workbook).toMatch(
      new RegExp(`<workbookPr[^>]*/>${lock}(?:<bookViews>.*</bookViews>)?<sheets>`),
    );
  });
});

describe("the cells left open in a locked sheet, after a save", () => {
  const OPEN = { locked: false, hidden: false };
  const lockOf = (ws: ExcelJS.Worksheet, at: string) => ws.getCell(at).protection;

  it("are open, a hidden formula is hidden, and every other cell is closed", async () => {
    const book = await opened(
      await file((ws) => {
        ws.getCell("B1").protection = { locked: false };
        ws.getCell("B2").value = 5;
        ws.getCell("B2").style = { protection: { locked: false }, numFmt: "0.00" };
        ws.getCell("B3").value = { formula: "B2*2", result: 10 };
        ws.getCell("B3").protection = { locked: true, hidden: true };
      }),
    );
    const { ws } = await saved(book);
    expect(["A1", "B1", "B2", "B3"].map((at) => lockOf(ws, at))).toEqual([
      undefined,
      OPEN,
      OPEN,
      { locked: true, hidden: true },
    ]);
    expect(ws.getCell("B2").numFmt).toBe("0.00");
  });

  it("are open in all of a merged field, because the file says it of each cell", async () => {
    const book = await opened(
      await file((ws) => {
        ws.getCell("B2").protection = { locked: false };
        ws.mergeCells("B2:C3");
      }),
    );
    const { ws } = await saved(book);
    expect(["B2", "C2", "B3", "C3"].map((at) => lockOf(ws, at))).toEqual([OPEN, OPEN, OPEN, OPEN]);
  });

  it("are open when the file says it with a word, as LibreOffice does", async () => {
    const book = await opened(
      await file(
        (ws) => {
          ws.getCell("B1").protection = { locked: false };
          ws.getCell("B2").value = { formula: "1+1", result: 2 };
          ws.getCell("B2").protection = { locked: true, hidden: true };
        },
        { [STYLES]: (xml) => xml.replace('locked="0"', 'locked="false"').replace('hidden="1"', 'hidden="true"') },
      ),
    );
    const { ws } = await saved(book);
    expect(["B1", "B2"].map((at) => lockOf(ws, at))).toEqual([OPEN, { locked: true, hidden: true }]);
  });
});

describe("the ranges that some people may edit", () => {
  const ranges = (...inner: string[]) => `<protectedRanges>${inner.join("")}</protectedRanges>`;
  const NAMED = '<protectedRange password="CC1A" sqref="A2:B3 D5" name="Ana&amp;co"/>';
  const HASHED =
    '<protectedRange sqref="C:C" name="Kilos" algorithmName="SHA-512" hashValue="q==" saltValue="A=" spinCount="1000"><securityDescriptor>O:WDG:WD</securityDescriptor></protectedRange>';
  const LOCK = '<sheetProtection sheet="1"/>';

  it("are in the saved file with their names and passwords, right after the lock", async () => {
    const book = await opened(await file(nothing, { [SHEET]: afterCells(LOCK + ranges(NAMED, HASHED)) }));
    expect((await saved(book)).sheet).toContain(`</sheetData>${LOCK}${ranges(NAMED, HASHED)}<`);
  });

  it("move with their rows, and go when none of their cells is left", async () => {
    const book = await opened(await file(nothing, { [SHEET]: afterCells(ranges(NAMED, HASHED)) }));
    const sheet = book.sheets["sheet-1"];
    const rows = Object.entries(sheet.rowData ?? {});
    sheet.rowData = Object.fromEntries(rows.map(([r, row]) => [Number(r) + 2, row]));
    expect((await saved(book)).sheet).toContain(ranges(NAMED.replace("A2:B3 D5", "A4:B5 D7"), HASHED));
    sheet.rowData = {};
    expect((await saved(book)).sheet).toContain(`</sheetData>${ranges(HASHED)}<`);
    sheet.columnData = {};
    expect((await saved(book)).sheet).not.toContain("protectedRange");
  });

  it("stay as they stand when their cells can't be read", async () => {
    const odd = NAMED.replace("A2:B3 D5", "#REF!");
    const book = await opened(await file(nothing, { [SHEET]: afterCells(ranges(odd)) }));
    expect((await saved(book)).sheet).toContain(ranges(odd));
  });
});
