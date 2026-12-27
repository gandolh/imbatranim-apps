import ExcelJS from "exceljs";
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
});
