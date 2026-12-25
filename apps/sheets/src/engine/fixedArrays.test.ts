import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IWorkbookData } from "@univerjs/presets";
import { univerToCsv } from "./csv";
import { createSheetEngine, type SheetEngine } from "./univer";
import { parse, serialize } from "./xlsxMapping";

// The engine of the window, on Univer's preset for Node: the same code, with the formulas in this thread.
type Cell = { setValue: (value: string | number) => void; clearContent: () => void; getDisplayValue: () => string };
type Api = {
  getActiveWorkbook: () => {
    getActiveSheet: () => { getRange: (address: string) => Cell; insertRowBefore: (row: number) => void };
  };
  getFormula: () => { onCalculationResultApplied: (timeout: number) => Promise<void> };
};
const held: { api: unknown } = vi.hoisted(() => ({ api: null }));

vi.mock("@univerjs/presets", async (original) => {
  const real = await original<typeof import("@univerjs/presets")>();
  const createUniver = (options: Parameters<typeof real.createUniver>[0]) => {
    const made = real.createUniver(options);
    held.api = made.univerAPI;
    return made;
  };
  return { ...real, createUniver };
});
vi.mock("@univerjs/preset-sheets-core", async () => {
  const { UniverSheetsNodeCorePreset } = await import("@univerjs/presets/preset-sheets-node-core");
  return { UniverSheetsCorePreset: () => UniverSheetsNodeCorePreset() };
});
vi.mock(
  "@univerjs/preset-sheets-core/locales/en-US",
  () => import("@univerjs/presets/preset-sheets-node-core/locales/en-US"),
);

let engine: SheetEngine;

beforeEach(() => {
  vi.stubGlobal(
    "Worker",
    class {
      terminate() {}
    },
  );
});
afterEach(() => {
  engine.destroy();
  vi.unstubAllGlobals();
});

type Sheet = ExcelJS.Worksheet;

function array(ws: Sheet, ref: string, formula: string, results: (string | number)[]): void {
  const [first] = ref.split(":");
  const top = ws.getCell(first);
  const [last] = ref.split(":").slice(-1);
  top.value = { formula, ref, shareType: "array", result: results[0] } as ExcelJS.CellFormulaValue;
  let at = 1;
  for (let row = top.fullAddress.row; row <= ws.getCell(last).fullAddress.row; row++) {
    for (let col = top.fullAddress.col; col <= ws.getCell(last).fullAddress.col; col++) {
      if (row === top.fullAddress.row && col === top.fullAddress.col) continue;
      const result = results[at++];
      if (result !== undefined) ws.getCell(row, col).value = result;
    }
  }
}

async function book(fill: (ws: Sheet) => void): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Rows");
  ws.addRows([
    [1, 5],
    [2, 5],
    [3, 5],
  ]);
  fill(ws);
  return wb.xlsx.writeBuffer();
}

// What Excel writes for an array that spills: `cm` on its cell, and the part that `cm` points into.
function spilling(bytes: ArrayBuffer, address: string): ArrayBuffer {
  const files = unzipSync(new Uint8Array(bytes));
  const change = (part: string, from: string | RegExp, to: string) => {
    const xml = strFromU8(files[part]);
    expect(xml).toMatch(from);
    files[part] = strToU8(xml.replace(from, to));
  };
  change("xl/worksheets/sheet1.xml", new RegExp(`<c r="${address}"`), `<c r="${address}" cm="1"`);
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheetMetadata+xml";
  change("[Content_Types].xml", "</Types>", `<Override PartName="/xl/metadata.xml" ContentType="${type}"/></Types>`);
  const relation = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/sheetMetadata";
  const entry = `<Relationship Id="rId99" Type="${relation}" Target="metadata.xml"/></Relationships>`;
  change("xl/_rels/workbook.xml.rels", "</Relationships>", entry);
  files["xl/metadata.xml"] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><metadata xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:xda="http://schemas.microsoft.com/office/spreadsheetml/2017/dynamicarray"><metadataTypes count="1"><metadataType name="XLDAPR" minSupportedVersion="120000" copy="1" pasteAll="1" pasteValues="1" merge="1" splitFirst="1" rowColShift="1" clearFormats="1" clearComments="1" assign="1" coerce="1" cellMeta="1"/></metadataTypes><futureMetadata name="XLDAPR" count="1"><bk><extLst><ext uri="{bdbb8cdc-fa1e-496e-a857-3c3f30c029c3}"><xda:dynamicArrayProperties fDynamic="1" fCollapsed="0"/></ext></extLst></bk></futureMetadata><cellMetadata count="1"><bk><rc t="1" v="0"/></bk></cellMetadata></metadata>`,
  );
  const packed = zipSync(files);
  return packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength) as ArrayBuffer;
}

async function open(bytes: ArrayBuffer) {
  engine = await createSheetEngine({} as HTMLElement);
  const { workbook } = await parse(bytes);
  engine.loadWorkbook(workbook);
  return (held.api as Api).getActiveWorkbook().getActiveSheet();
}

async function saved() {
  const snapshot = (await engine.snapshot()) as IWorkbookData;
  const xml = strFromU8(unzipSync(new Uint8Array(await serialize(snapshot)))["xl/worksheets/sheet1.xml"]);
  const cell = (address: string) => new RegExp(`<c r="${address}"[^>]*?(?:/>|>(.*?)</c>)`).exec(xml)?.[1] ?? "";
  return { snapshot, cells: (...addresses: string[]) => addresses.map(cell) };
}

const SIX = "<v>6</v>";
const NINE = "<v>9</v>";
const sum = (ref: string, of: string, v: number) => `<f t="array" ref="${ref}">SUM(${of})</f><v>${v}</v>`;

describe("an array with one result over several cells", { timeout: 60_000 }, () => {
  const column = (ws: Sheet) => array(ws, "C1:C3", "SUM(A1:A3)", [6, 6, 6]);

  it("is saved with the result in every cell, without an edit, after one, and after a row is added above", async () => {
    const sheet = await open(await book(column));
    expect((await saved()).cells("C1", "C2", "C3")).toEqual([sum("C1:C3", "A1:A3", 6), SIX, SIX]);
    sheet.getRange("A2").setValue(5);
    expect((await saved()).cells("C1", "C2", "C3")).toEqual([sum("C1:C3", "A1:A3", 9), NINE, NINE]);
    sheet.insertRowBefore(0);
    expect((await saved()).cells("C1", "C2", "C3", "C4")).toEqual(["", sum("C2:C4", "A2:A4", 9), NINE, NINE]);
  });

  it("does so over a row, and for a result in words", async () => {
    const sheet = await open(
      await book((ws) => {
        array(ws, "C1:E1", "SUM(A1:A3)", [6, 6, 6]);
        array(ws, "C5:D6", 'IF(A1>1,"B1:B2 is much","little")', ["little", "little", "little", "little"]);
      }),
    );
    sheet.getRange("A1").setValue(4);
    const { snapshot, cells } = await saved();
    expect(cells("C1", "D1", "E1")).toEqual([sum("C1:E1", "A1:A3", 9), NINE, NINE]);
    const words = snapshot.sheets["sheet-1"].cellData;
    expect([words?.[4]?.[3]?.v, words?.[5]?.[2]?.v, words?.[5]?.[3]?.v]).toEqual(Array(3).fill("B1:B2 is much"));
  });

  it("does so when the file has the formula alone, without results", async () => {
    await open(
      await book((ws) => {
        ws.getCell("C1").value = {
          formula: "SUM(A1:A3)",
          ref: "C1:C3",
          shareType: "array",
        } as ExcelJS.CellFormulaValue;
      }),
    );
    expect((await saved()).cells("C1", "C2", "C3")).toEqual([sum("C1:C3", "A1:A3", 6), SIX, SIX]);
  });

  it("shows it in every cell, as the first cell changes, without an edit or a step to undo", async () => {
    const sheet = await open(await book(column));
    const shown = () => ["C1", "C2", "C3"].map((address) => sheet.getRange(address).getDisplayValue());
    await vi.waitFor(() => expect(shown()).toEqual(["6", "6", "6"]));
    await new Promise((resolve) => setTimeout(resolve, 0));
    sheet.getRange("A2").setValue(5);
    const edits = engine.editCount();
    await vi.waitFor(() => expect(shown()).toEqual(["9", "9", "9"]), 10_000);
    expect(engine.editCount()).toBe(edits);
  });

  it("shows it in every cell on opening when the file has it in the first one only", async () => {
    const sheet = await open(await book((ws) => array(ws, "C1:C2", "SUM(A1:A3)", [6])));
    await vi.waitFor(() => expect(sheet.getRange("C2").getDisplayValue()).toBe("6"), 10_000);
  });

  it("comes to an end when it reads its own cells", { timeout: 20_000 }, async () => {
    await open(await book((ws) => array(ws, "C1:C3", "SUM(A1:A3)+C2", [])));
    const { cells } = await saved();
    const [first, second] = cells("C1", "C2");
    expect(first).toContain('ref="C1:C3"');
    expect(first.endsWith(second)).toBe(true);
  });

  it("counts in the formulas that read its cells, and in an array that does", async () => {
    const sheet = await open(
      await book((ws) => {
        column(ws);
        ws.getCell("E1").value = { formula: "SUM(C1:C3)", result: 18 };
        array(ws, "G1:H1", "SUM(C1:C3)+1", [19, 19]);
        ws.getCell("I1").value = { formula: "G1+H1", result: 38 };
      }),
    );
    sheet.getRange("A2").setValue(5);
    const { cells } = await saved();
    expect(cells("E1", "H1", "I1")).toEqual(["<f>SUM(C1:C3)</f><v>27</v>", "<v>28</v>", "<f>G1+H1</f><v>56</v>"]);
    sheet.getRange("C2").setValue(7);
    expect((await saved()).cells("E1", "I1")).toEqual(["<f>SUM(C1:C3)</f><v>16</v>", "<f>G1+H1</f><v>34</v>"]);
  });

  it("keeps a number typed into it, with no range over it, and fills the range again without it", async () => {
    const sheet = await open(await book(column));
    sheet.getRange("C2").setValue(7);
    expect((await saved()).cells("C1", "C2", "C3")).toEqual([sum("C1", "A1:A3", 6), "<v>7</v>", ""]);
    sheet.getRange("C2").clearContent();
    expect((await saved()).cells("C1", "C2", "C3")).toEqual([sum("C1:C3", "A1:A3", 6), SIX, SIX]);
  });

  it("is one cell's array once another formula is typed over it", async () => {
    const sheet = await open(await book(column));
    sheet.getRange("C1").setValue("=MAX(A1:A3)");
    const { cells } = await saved();
    expect(cells("C1", "C2", "C3")).toEqual(['<f t="array" ref="C1">MAX(A1:A3)</f><v>3</v>', "", ""]);
  });

  it("is one cell's array when the file says that it spills", async () => {
    const sheet = await open(spilling(await book(column), "C1"));
    sheet.getRange("A2").setValue(5);
    expect((await saved()).cells("C1", "C2", "C3")).toEqual([sum("C1", "A1:A3", 9), "", ""]);
  });

  it("goes from several results to one and back without #SPILL!", async () => {
    const filter = "_xlfn._xlws.FILTER(A1:A3,B1:B3=5)</f>";
    const sheet = await open(await book((ws) => array(ws, "C1:C3", "_xlfn._xlws.FILTER(A1:A3,B1:B3=5)", [1, 2, 3])));
    sheet.getRange("B1").setValue(0);
    sheet.getRange("B2").setValue(0);
    const three = "<v>3</v>";
    const range = '<f t="array" ref="C1:C3">';
    expect((await saved()).cells("C1", "C2", "C3")).toEqual([`${range}${filter}${three}`, three, three]);
    sheet.getRange("B1").setValue(5);
    sheet.getRange("B2").setValue(5);
    expect((await saved()).cells("C1", "C2", "C3")).toEqual([`${range}${filter}<v>1</v>`, "<v>2</v>", three]);
  });

  it("leaves an array with as many results as cells, equal ones too, and one with an error", async () => {
    const sheet = await open(
      await book((ws) => {
        array(ws, "C1:C3", "A1:A3*0+B1:B3", [5, 5, 5]);
        array(ws, "E1:E3", "1/SUM(A1:A3)", [1 / 6, 1 / 6, 1 / 6]);
      }),
    );
    const products = '<f t="array" ref="C1:C3">A1:A3*0+B1:B3</f><v>5</v>';
    expect((await saved()).cells("C1", "C2", "C3")).toEqual([products, "<v>5</v>", "<v>5</v>"]);
    sheet.getRange("B3").setValue(8);
    sheet.getRange("A3").setValue(-3);
    const { cells } = await saved();
    expect(cells("C1", "C2", "C3")).toEqual([products, "<v>5</v>", "<v>8</v>"]);
    expect(cells("E1", "E2", "E3")).toEqual(['<f t="array" ref="E1:E3">1/SUM(A1:A3)</f><v>#DIV/0!</v>', "", ""]);
  });

  it("gives a CSV what the window shows", async () => {
    const sheet = await open(await book(column));
    sheet.getRange("A2").setValue(5);
    const { snapshot } = await saved();
    expect(univerToCsv(snapshot).split(/\r?\n/).slice(0, 3)).toEqual(["1,5,9", "5,5,9", "3,5,9"]);
  });
});
