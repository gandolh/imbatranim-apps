import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { IWorkbookData } from "@univerjs/presets";
import { parse, serialize } from "./xlsxMapping";

const WORKBOOK = "xl/workbook.xml";
const sheetPart = (n: number) => `xl/worksheets/sheet${n}.xml`;

type Name = [name: string, sheet: number, text: string];

async function file(sheets: string[], names: Name[], breaks: Record<number, string> = {}): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  for (const name of sheets) wb.addWorksheet(name).getCell("A1").value = name;
  const files = unzipSync(new Uint8Array(await wb.xlsx.writeBuffer()));
  const edit = (part: string, change: (xml: string) => string) =>
    (files[part] = strToU8(change(strFromU8(files[part]))));
  const defined = names.map(
    ([name, sheet, text]) => `<definedName name="${name}" localSheetId="${sheet}">${text}</definedName>`,
  );
  if (names.length > 0)
    edit(WORKBOOK, (xml) => xml.replace("<calcPr", `<definedNames>${defined.join("")}</definedNames><calcPr`));
  for (const [n, xml] of Object.entries(breaks))
    edit(sheetPart(Number(n)), (s) => s.replace("</worksheet>", `${xml}</worksheet>`));
  return zipSync(files).slice().buffer;
}

const opened = async (bytes: ArrayBuffer) => (await parse(bytes)).workbook as IWorkbookData;

async function saved(workbook: IWorkbookData) {
  const files = unzipSync(new Uint8Array(await serialize(workbook)));
  const text = (part: string) => strFromU8(files[part]);
  const names = [...text(WORKBOOK).matchAll(/<definedName name="([^"]*)" localSheetId="(\d+)">(.*?)<\/definedName>/g)];
  return {
    workbook: text(WORKBOOK),
    names: names.map(([, name, sheet, area]): Name => [name, Number(sheet), area]),
    text,
  };
}

const AREA = "_xlnm.Print_Area";
const TITLES = "_xlnm.Print_Titles";

describe("print areas and repeated rows, after a save", () => {
  it("are one name each for a sheet, with every part of it, every address fixed and the sheet in quotes", async () => {
    const names: Name[] = [
      [AREA, 0, "Kilos!$A$1:$C$10,Kilos!$E1:$F20"],
      [TITLES, 0, "Kilos!$A:$A,Kilos!$1:$2"],
      [AREA, 2, "'Ana&apos;&apos;s list'!$A:$C"],
    ];
    const { workbook, names: written } = await saved(await opened(await file(["Kilos", "Plain", "Ana's list"], names)));
    expect(written).toEqual([
      [AREA, 0, "&apos;Kilos&apos;!$A$1:$C$10,&apos;Kilos&apos;!$E$1:$F$20"],
      [TITLES, 0, "&apos;Kilos&apos;!$A:$A,&apos;Kilos&apos;!$1:$2"],
      [AREA, 2, "&apos;Ana&apos;&apos;s list&apos;!$A:$C"],
    ]);
    expect(workbook).toMatch(/<\/sheets><definedNames>.*<\/definedNames><calcPr/);
  });

  it("stay on their own sheet when the sheets change places, one is renamed and one is gone", async () => {
    const names: Name[] = [
      [AREA, 0, "One!$A$1:$B$2"],
      [AREA, 1, "Two!$C$3"],
      [TITLES, 2, "Three!$1:$1"],
    ];
    const workbook = await opened(await file(["One", "Two", "Three"], names));
    workbook.sheetOrder = ["sheet-3", "sheet-2"];
    workbook.sheets["sheet-2"].name = "Pears";
    expect((await saved(workbook)).names).toEqual([
      [TITLES, 0, "&apos;Three&apos;!$1:$1"],
      [AREA, 1, "&apos;Pears&apos;!$C$3"],
    ]);
  });

  it("follow a sheet that got a name that Excel takes when the file was opened", async () => {
    const bytes = await file(["Kept"], [[AREA, 0, "History!$A$1:$B$2"]]);
    const files = unzipSync(new Uint8Array(bytes));
    files[WORKBOOK] = strToU8(strFromU8(files[WORKBOOK]).replace('name="Kept"', 'name="History"'));
    const { names } = await saved(await opened(zipSync(files).slice().buffer));
    expect(names).toEqual([[AREA, 0, "&apos;History 2&apos;!$A$1:$B$2"]]);
  });

  it.each(["OFFSET(One!$A$1,0,0,COUNTA(One!$A:$A),3)", "One!#REF!", "One!$C$9:$A$1", "Two!$A$1:$B$2"])(
    "are written back as they stand when they are no list of the sheet's ranges: %s",
    async (text) => {
      const { names } = await saved(await opened(await file(["One", "Two"], [[AREA, 0, text]])));
      expect(names).toEqual([[AREA, 0, text]]);
    },
  );

  it("name a renamed sheet by its new name in a formula, and go with a deleted one", async () => {
    const workbook = await opened(await file(["One", "Two"], [[AREA, 0, "OFFSET(Two!$A$1,0,0,5,3)"]]));
    workbook.sheets["sheet-2"].name = "Pears";
    expect((await saved(workbook)).names).toEqual([[AREA, 0, "OFFSET(&apos;Pears&apos;!$A$1,0,0,5,3)"]]);
    workbook.sheetOrder = ["sheet-1"];
    expect((await saved(workbook)).names).toEqual([]);
  });

  it("are one name also when the file has it twice, as ExcelJS writes an area of two parts", async () => {
    const names: Name[] = [
      [AREA, 0, "'One'!$A1:$B2"],
      [AREA, 0, "'One'!$D4:$E5"],
    ];
    const written = (await saved(await opened(await file(["One"], names)))).names;
    expect(written).toEqual([[AREA, 0, "&apos;One&apos;!$A$1:$B$2,&apos;One&apos;!$D$4:$E$5"]]);
  });

  it("are the only names written, and none for a workbook without them", async () => {
    const other: Name[] = [["_xlnm._FilterDatabase", 0, "One!$A$1:$B$2"]];
    expect((await saved(await opened(await file(["One"], other)))).workbook).not.toContain("definedName");
  });
});

describe("page breaks, after a save", () => {
  const ROWS =
    '<rowBreaks count="2" manualBreakCount="1"><brk id="20" min="0" max="16383" man="1"/><brk id="1500" max="16383"/></rowBreaks>';
  const COLUMNS = '<colBreaks count="1" manualBreakCount="1"><brk id="3" max="1048575" man="1"/></colBreaks>';

  it("are where they were, past the shown rows too, and only on the sheet that has them", async () => {
    const { text } = await saved(await opened(await file(["One", "Two"], [], { 1: ROWS + COLUMNS })));
    expect(text(sheetPart(1))).toContain(ROWS + COLUMNS);
    expect(text(sheetPart(2))).not.toContain("Breaks");
  });
});
