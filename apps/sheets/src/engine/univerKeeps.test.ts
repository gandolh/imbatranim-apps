import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterEach, describe, expect, it } from "vitest";
import { createUniver, LocaleType, type IWorkbookData } from "@univerjs/presets";
import { UniverSheetsNodeCorePreset } from "@univerjs/presets/preset-sheets-node-core";
import enUS from "@univerjs/presets/preset-sheets-node-core/locales/en-US";
import { carryLooks, type LiveCells } from "./cellLook";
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
  // As the engine does it for the window.
  univerAPI.onCommandExecuted((command) => carryLooks(book.getWorkbook() as unknown as LiveCells, command));
  return { book, sheet: book.getActiveSheet(), saved: () => saved(book.save()) };
}

async function saved(snapshot: IWorkbookData): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await serialize(snapshot));
  return wb;
}

async function file(fill: (wb: ExcelJS.Workbook) => void | Promise<void>): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  await fill(wb);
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

  it("has the looks of a cell through typing, clearing, a new fill, a row above and undo", async () => {
    const hatched = { type: "pattern", pattern: "lightUp", fgColor: { argb: "FF336699" } } as const;
    const {
      book,
      sheet,
      saved: savedNow,
    } = await opened(
      await file((wb) => {
        const row = wb.addWorksheet("S").addRow(["typed over", "cleared", "filled", "centred", "wiped"]);
        row.eachCell((cell) => Object.assign(cell, { fill: hatched, alignment: { horizontal: "left", indent: 2 } }));
      }),
    );
    sheet.getRange("A1").setValue("new words");
    sheet.getRange("B1").clearContent();
    sheet.getRange("B1").setValue("typed again");
    sheet.getRange("C1").setBackground("#ff0000");
    sheet.getRange("D1").setHorizontalAlignment("center");
    sheet.getRange("E1").clearFormat();
    sheet.insertRowBefore(0);
    const looks = async () => {
      const row = (await savedNow()).worksheets[0].getRow(2);
      return [1, 2, 3, 4, 5].map((c) => [
        (row.getCell(c).fill as ExcelJS.FillPattern)?.pattern,
        row.getCell(c).alignment,
      ]);
    };
    const kept = ["lightUp", { horizontal: "left", indent: 2 }];
    const [, indented] = kept;
    const now = [kept, kept, ["solid", indented], ["lightUp", { horizontal: "center" }], [undefined, undefined]];
    expect(await looks()).toEqual(now);
    book.undo();
    book.undo();
    sheet.insertRowBefore(0);
    expect((await looks())[4]).toEqual(kept);
  });

  it("has a deleted row's looks again after undo, and a pasted one's no longer", async () => {
    const {
      book,
      sheet,
      saved: savedNow,
    } = await opened(
      await file((wb) => {
        const ws = wb.addWorksheet("S");
        ws.addRow(["plain", "indented"]).getCell(2).alignment = { indent: 2 };
        ws.getCell("C2").alignment = { indent: 3 };
      }),
    );
    const indents = async () => {
      const [ws] = (await savedNow()).worksheets;
      return ["A1", "B1", "C1", "C2"].map((at) => ws.getCell(at).alignment?.indent);
    };
    sheet.deleteRow(1);
    sheet.deleteRow(0);
    book.undo();
    book.undo();
    expect(await indents()).toEqual([undefined, 2, undefined, 3]);
    sheet.getRange("A1").setValues([[sheet.getRange("B1").getCellData() ?? {}]]);
    expect(await indents()).toEqual([2, 2, undefined, 3]);
    book.undo();
    expect(await indents()).toEqual([undefined, 2, undefined, 3]);
  });

  it("has the turn of wrapped text through typing, clearing, a row above and undo, unless a person sets another", async () => {
    const {
      book,
      sheet,
      saved: savedNow,
    } = await opened(
      await file((wb) => {
        const row = wb.addWorksheet("S").addRow(["typed", "cleared", "leaning", "level", "one line", "wiped"]);
        row.eachCell((cell) => (cell.alignment = { textRotation: 90, wrapText: true }));
      }),
    );
    const turns = async (row: number) => {
      const cells = (await savedNow()).worksheets[0].getRow(row);
      return [1, 2, 3, 4, 5, 6].map((c) => {
        const { textRotation, wrapText } = cells.getCell(c).alignment ?? {};
        return [textRotation, wrapText];
      });
    };
    const asInFile = [90, true];
    sheet.getRange("A1").setValue("new words");
    sheet.getRange("B1").clearContent();
    sheet.getRange("C1").setTextRotation(-45);
    sheet.getRange("D1").setTextRotation(0);
    sheet.getRange("E1").setWrap(false);
    sheet.getRange("F1").clearFormat();
    const now = [asInFile, asInFile, [45, true], [undefined, true], [90, undefined], [undefined, undefined]];
    expect(await turns(1)).toEqual(now);
    sheet.insertRowBefore(0);
    expect(await turns(2)).toEqual(now);
    sheet.deleteRow(1);
    expect((await turns(2))[0]).toEqual([undefined, undefined]);
    book.undo();
    expect(await turns(2)).toEqual(now);
    for (let steps = 0; steps < 4; steps++) book.undo();
    expect(await turns(1)).toEqual([asInFile, asInFile, [45, true], asInFile, asInFile, asInFile]);
  });

  it("has a column's style one column further when one is added before it, and on what is typed there", async () => {
    const yellow = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF2CC" } } as const;
    const { sheet, saved: savedNow } = await opened(
      await file((wb) => {
        const ws = wb.addWorksheet("S");
        ws.addRow(["a", "plain"]);
        ws.getColumn(2).style = { fill: yellow, numFmt: "0.00" };
        ws.getRow(3).fill = yellow;
        ws.getRow(3).height = 20;
      }),
    );
    sheet.insertColumnBefore(1);
    sheet.insertRowBefore(0);
    sheet.getRange("C4").setValue(1.5);
    sheet.getRange("D4").setValue(2);
    sheet.getRange("C3").setValue(3);
    const [ws] = (await savedNow()).worksheets;
    expect([2, 3, 4].map((c) => ws.getColumn(c).style.fill)).toEqual([undefined, yellow, undefined]);
    expect([3, 4].map((r) => ws.getRow(r).fill)).toEqual([undefined, yellow]);
    expect(ws.getCell("C3").style).toMatchObject({ fill: yellow, numFmt: "0.00" });
    expect(["C2", "B4", "D4"].map((at) => ws.getCell(at).fill)).toMatchObject([{ pattern: "none" }, yellow, yellow]);
  });

  it("has the print area, the repeated rows and the breaks further down when a row is added above them", async () => {
    const files = unzipSync(
      new Uint8Array(
        await file((wb) => void wb.addWorksheet("S").addRows(Array.from({ length: 12 }, (_, r) => [r + 1]))),
      ),
    );
    const edit = (part: string, before: string, xml: string) =>
      (files[part] = strToU8(strFromU8(files[part]).replace(before, xml + before)));
    const names = ["Area", "Titles"].map((what, i) => {
      const text = ["S!$A$3:$C$10", "S!$1:$2"][i];
      return `<definedName name="_xlnm.Print_${what}" localSheetId="0">${text}</definedName>`;
    });
    edit("xl/workbook.xml", "<calcPr", `<definedNames>${names.join("")}</definedNames>`);
    edit("xl/worksheets/sheet1.xml", "</worksheet>", '<rowBreaks count="1"><brk id="6" man="1"/></rowBreaks>');
    const { book, sheet } = await opened(zipSync(files).slice().buffer);
    const printed = async () => {
      const parts = unzipSync(new Uint8Array(await serialize(book.save())));
      const areas = [...strFromU8(parts["xl/workbook.xml"]).matchAll(/!([$\w:]+)<\/definedName>/g)].map(([, at]) => at);
      return [...areas, /<brk id="(\d+)"/.exec(strFromU8(parts["xl/worksheets/sheet1.xml"]))?.[1]];
    };
    expect(await printed()).toEqual(["$A$3:$C$10", "$1:$2", "6"]);
    sheet.insertRowBefore(0);
    expect(await printed()).toEqual(["$A$4:$C$11", "$2:$3", "7"]);
    sheet.insertRowAfter(10);
    expect(await printed()).toEqual(["$A$4:$C$11", "$2:$3", "7"]);
    sheet.deleteRow(10);
    expect(await printed()).toEqual(["$A$4:$C$11", "$2:$3", "7"]);
    book.undo();
    sheet.insertRowBefore(4);
    expect(await printed()).toEqual(["$A$4:$C$12", "$2:$3", "8"]);
    sheet.insertColumnBefore(0);
    expect(await printed()).toEqual(["$B$4:$D$12", "$2:$3", "8"]);
  });

  it("has the lock, and the cells open that were left open, when they are emptied and typed into again", async () => {
    const {
      book,
      sheet,
      saved: savedNow,
    } = await opened(
      await file(async (wb) => {
        const ws = wb.addWorksheet("Form");
        ws.addRows([["name", "Ana"], ["kilos", 5], ["total"]]);
        for (const at of ["B1", "B2"]) ws.getCell(at).protection = { locked: false };
        ws.getColumn(4).style = { protection: { locked: false } };
        await ws.protect("plums", { formatCells: true, spinCount: 10 });
      }),
    );
    const locks = async () => {
      const [ws] = (await savedNow()).worksheets;
      return ["B1", "B2", "B3", "D2", "D3"].map((at) => ws.getCell(at).protection?.locked ?? true);
    };
    sheet.getRange("B1").clearContent();
    sheet.getRange("B1").setValue("Ion");
    sheet.getRange("D2").setValue("a new one");
    sheet.getRange("D3").setValue("a bold one").setFontWeight("bold");
    expect(await locks()).toEqual([false, false, true, false, false]);
    sheet.deleteRow(0);
    book.undo();
    expect(await locks()).toEqual([false, false, true, false, false]);
    const { sheetProtection } = (await savedNow()).worksheets[0] as unknown as { sheetProtection: object };
    expect(sheetProtection).toMatchObject({ sheet: true, algorithmName: "SHA-512", spinCount: 10, formatCells: true });
  });
});
