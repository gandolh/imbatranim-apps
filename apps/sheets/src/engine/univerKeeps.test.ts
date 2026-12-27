import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterEach, describe, expect, it } from "vitest";
import { createUniver, LocaleType, type IWorkbookData } from "@univerjs/presets";
import { UniverSheetsNodeCorePreset } from "@univerjs/presets/preset-sheets-node-core";
import enUS from "@univerjs/presets/preset-sheets-node-core/locales/en-US";
import { parse, serialize } from "./xlsxMapping";

// What a file says and Univer has no word for must come back out of Univer's own `save()`.
let close = () => {};
afterEach(() => close());

async function opened(bytes: ArrayBuffer) {
  const { univer, univerAPI } = createUniver({
    locale: LocaleType.EN_US,
    locales: { [LocaleType.EN_US]: enUS },
    presets: [UniverSheetsNodeCorePreset()],
  });
  close = () => univer.dispose();
  const book = univerAPI.createWorkbook((await parse(bytes)).workbook);
  return { book, sheet: book.getActiveSheet(), saved: () => saved(book.save()) };
}

async function saved(snapshot: IWorkbookData): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await serialize(snapshot));
  return wb;
}

async function file(fill: (wb: ExcelJS.Workbook) => void): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  fill(wb);
  return wb.xlsx.writeBuffer();
}

describe("a workbook that went through Univer", { timeout: 60_000 }, () => {
  it("still says who made it, when, and what it is called", async () => {
    const facts = { creator: "Ana", title: "The north orchard", created: new Date("2019-03-04T05:06:07Z") };
    const book = await opened(
      await file((wb) => {
        Object.assign(wb, facts);
        wb.addWorksheet("S").getCell("A1").value = 1;
      }),
    );
    book.sheet.getRange("A1").setValue(2);
    expect(await book.saved()).toMatchObject(facts);
  });

  it("has the mark beside a closed group one row further down when a row is added above", async () => {
    const bytes = await file((wb) => {
      const ws = wb.addWorksheet("S");
      for (let r = 1; r <= 6; r++) ws.addRow([r]);
      for (const r of [2, 3]) Object.assign(ws.getRow(r), { hidden: true, outlineLevel: 1 });
    });
    const files = unzipSync(new Uint8Array(bytes));
    const SHEET = "xl/worksheets/sheet1.xml";
    files[SHEET] = strToU8(strFromU8(files[SHEET]).replace('<row r="4"', '<row r="4" collapsed="true"'));
    const { book, sheet } = await opened(zipSync(files).slice().buffer);
    const marks = async () => {
      const xml = strFromU8(unzipSync(new Uint8Array(await serialize(book.save())))[SHEET]);
      return [...xml.matchAll(/<row r="(\d+)"[^>]*collapsed="1"/g)].map(([, r]) => Number(r));
    };
    expect(await marks()).toEqual([4]);
    sheet.insertRowBefore(0);
    expect(await marks()).toEqual([5]);
    sheet.showRows(2, 2);
    expect(await marks()).toEqual([]);
  });

  it("has the tab's colour and the gridlines that were set in it, and the zoom that the file had", async () => {
    const book = await opened(
      await file((wb) => {
        const view = { state: "frozen", ySplit: 1, zoomScale: 80, rightToLeft: true } as const;
        wb.addWorksheet("S", { views: [view] }).getCell("A1").value = 1;
      }),
    );
    book.sheet.setTabColor("#00aa55");
    book.sheet.setHiddenGridlines(true);
    const [ws] = (await book.saved()).worksheets;
    expect(ws.properties.tabColor).toEqual({ argb: "FF00AA55" });
    const view = { state: "frozen", ySplit: 1, showGridLines: false, zoomScale: 80, rightToLeft: true };
    expect(ws.views[0]).toMatchObject(view);
  });

  it("has the angle of a cell that was turned in it, and of one that the file has turned", async () => {
    const book = await opened(
      await file((wb) => {
        const ws = wb.addWorksheet("S");
        ws.addRow(["up", "straight", "raised"]);
        ws.getCell("A1").alignment = { textRotation: 30 };
        ws.getCell("C1").font = { name: "Calibri", size: 11, vertAlign: "superscript", underline: "double" };
      }),
    );
    book.sheet.getRange("A1").setValue("typed");
    book.sheet.getRange("C1").setFontWeight("bold");
    book.sheet.getRange("B1").setTextRotation(-45);
    const [ws] = (await book.saved()).worksheets;
    expect(["A1", "B1"].map((at) => ws.getCell(at).alignment?.textRotation)).toEqual([30, 45]);
    expect(ws.getCell("C1").font).toMatchObject({ bold: true, vertAlign: "superscript", underline: "double" });
  });

  it("has the paper, the header and the fit of each sheet, and its links", async () => {
    const bytes = await file((wb) => {
      const pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToHeight: 0 } as const;
      const ws = wb.addWorksheet("S", { pageSetup, headerFooter: { oddHeader: "&LPlums && pears" } });
      ws.getCell("A1").value = { text: "plums", hyperlink: "https://example.test/" };
      wb.addWorksheet("Plain").getCell("A1").value = 1;
    });
    const book = await opened(bytes);
    book.sheet.insertRowBefore(0);
    const [ws, plain] = (await book.saved()).worksheets;
    expect(ws.pageSetup).toMatchObject({ orientation: "landscape", paperSize: 9, fitToPage: true, fitToHeight: 0 });
    expect(ws.headerFooter.oddHeader).toBe("&LPlums && pears");
    expect(ws.getCell("A2").hyperlink).toBe("https://example.test/");
    expect(plain.pageSetup).toMatchObject({ orientation: "portrait", fitToPage: false });
  });
});
