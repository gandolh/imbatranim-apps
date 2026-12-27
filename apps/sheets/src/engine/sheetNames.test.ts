import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { ICellData, IWorkbookData, IWorksheetData } from "@univerjs/presets";
import { renameInFormula, renameInLink, sheetNames } from "./sheetNames";
import { parse, serialize } from "./xlsxMapping";

const LONG = "The orchard's harvest of 2026 by variety";
const CUT = "The orchard's harvest of 2026 b";

describe("the names that Excel takes", () => {
  it.each<[string, string[], string[]]>([
    ["leaves alone a name that Excel takes", ["Data", " a & b's ", "HistoryOf", "x".repeat(31)], []],
    ["cuts a longer one to 31 signs", [LONG], [CUT]],
    [
      "numbers one that is taken after the cut",
      [`${LONG} 1`, `${LONG} 2`, LONG],
      [CUT, `${CUT.slice(0, 29)} 2`, `${CUT.slice(0, 29)} 3`],
    ],
    [
      "gives a name to the sheet that had it, though an earlier one is cut to it",
      [LONG, CUT],
      [`${CUT.slice(0, 29)} 2`, CUT],
    ],
    ["numbers the reserved one, in any case", ["History", "Data", "HISTORY"], ["History 2", "Data", "HISTORY 3"]],
    ["takes no number that another sheet has", ["History", "history 2"], ["History 3", "history 2"]],
    ["numbers the second of two that differ in capitals only", ["Data", "DATA"], ["Data", "DATA 2"]],
    ["puts a line for a sign that Excel forbids", ["a:b\\c/d?e*f[g]", "[x]"], ["a_b_c_d_e_f_g_", "_x_"]],
    [
      "drops an apostrophe at either end, also one that the cut puts there",
      ["''90s'", `${"x".repeat(30)}'s`],
      ["90s", "x".repeat(30)],
    ],
    ["doesn't cut a sign of two halves in the middle", [`${"x".repeat(30)}\u{1F34E} tree`], ["x".repeat(30)]],
    [
      "numbers inside the 31 signs past ten too",
      Array(10).fill("y".repeat(40)),
      ["y".repeat(31), ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${"y".repeat(29)} ${n}`), `${"y".repeat(28)} 10`],
    ],
    ["gives one to a sheet without any", ["", "'"], ["Sheet", "Sheet 2"]],
  ])("%s", (_what, names, expected) => {
    expect(sheetNames(names).names).toEqual(expected.length ? expected : names);
  });
});

describe("a formula that names a sheet", () => {
  const { renamed } = sheetNames(["History", LONG, "Now", "a:b", "now"]);

  it.each([
    ["=History!A1+history!$B$2", "='History 2'!A1+'History 2'!$B$2"],
    ["=SUM('HISTORY'!A1:B2,History!A:A)", "=SUM('History 2'!A1:B2,'History 2'!A:A)"],
    [`='The orchard''s harvest of 2026 by variety'!A1`, `='The orchard''s harvest of 2026 b'!A1`],
    ["='a:b'!A1", "='a_b'!A1"],
    ["=SUM(History:Now!A1,'Now:History'!A1)", "=SUM('History 2:Now'!A1,'Now:History 2'!A1)"],
  ])("follows it: %s", (formula, expected) => {
    expect(renameInFormula(formula, renamed)).toBe(expected);
  });

  it.each([
    ['="History"&A1'],
    ['="see ""History!A1"" and \'History\'!A1"&Now!A1'],
    ["=History+MyHistory!A1+My.History!A1+History_1!A1"],
    ["='My History'!A1+Now!A1+NOW!A1"],
    ["=[1]History!A1+'[Book.xlsx]History'!A1+'[1]Now:History'!A1"],
    ["=SUM(Table1[History!A1])+Table1['[History!A1]"],
  ])("leaves the rest of it: %s", (formula) => {
    expect(renameInFormula(formula, renamed)).toBe(formula);
  });
});

describe("a link to a place in the workbook", () => {
  const { renamed } = sheetNames(["History", LONG, "Now"]);

  it.each([
    [
      { place: "History!A1", tip: "History!A1" },
      { place: "'History 2'!A1", tip: "History!A1" },
    ],
    [{ place: "'The orchard''s harvest of 2026 by variety'!B2" }, { place: "'The orchard''s harvest of 2026 b'!B2" }],
    [{ place: `${LONG}!B2` }, { place: "'The orchard''s harvest of 2026 b'!B2" }],
    [{ address: "#History!A1" }, { address: "#'History 2'!A1" }],
  ])("follows the name: %j", (link, expected) => {
    expect(renameInLink(link, renamed)).toEqual(expected);
  });

  it.each([
    [{ place: "Now!A1" }],
    [{ place: "History" }],
    [{ address: "https://example.test/History!A1" }],
    [{ address: "other.xlsx", place: "History!A1" }],
  ])("leaves one that is no place on such a sheet: %j", (link) => {
    expect(renameInLink(link, renamed)).toEqual(link);
  });
});

const escaped = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

// ExcelJS writes no such names itself, so they go into the file afterwards.
async function opened(names: string[], fill: (sheets: ExcelJS.Worksheet[]) => void) {
  const wb = new ExcelJS.Workbook();
  fill(names.map((_, i) => wb.addWorksheet(`S${i + 1}`)));
  const files = unzipSync(new Uint8Array(await wb.xlsx.writeBuffer()));
  const list = strFromU8(files["xl/workbook.xml"]);
  files["xl/workbook.xml"] = strToU8(list.replace(/ name="S(\d)"/g, (_all, n) => ` name="${escaped(names[n - 1])}"`));
  const { workbook } = await parse(zipSync(files).slice().buffer);
  const sheets = (workbook.sheetOrder ?? []).map((id): Partial<IWorksheetData> => workbook.sheets?.[id] ?? {});
  return { workbook: workbook as IWorkbookData, sheets };
}

async function savedFile(workbook: IWorkbookData): Promise<ExcelJS.Worksheet[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await serialize(workbook));
  return wb.worksheets;
}

const formula = (text: string) => ({ formula: text, result: 1 });

describe("a workbook with a name that Excel doesn't take", () => {
  it("opens and is saved when a name is too long, with the sheet's own row height and the formulas on it", async () => {
    const { workbook, sheets } = await opened([LONG, "Sums"], ([long, sums]) => {
      long.properties.defaultRowHeight = 30;
      long.getCell("A1").value = 4;
      sums.getCell("A1").value = formula(`'${LONG.replace("'", "''")}'!A1500*2`);
    });
    expect(sheets.map((sheet) => sheet.name)).toEqual([CUT, "Sums"]);
    expect(sheets[0]).toMatchObject({ defaultRowHeight: 40, rowCount: 1500 });

    const [long, sums] = await savedFile(workbook);
    expect([long.name, sums.name]).toEqual([CUT, "Sums"]);
    expect(long.properties.defaultRowHeight).toBe(30);
    expect(sums.getCell("A1").formula).toBe("'The orchard''s harvest of 2026 b'!A1500*2");
  });

  it("opens and is saved with a sheet called History, whose word in a text stays", async () => {
    const { workbook, sheets } = await opened(["History", "Now"], ([, now]) => {
      now.getCell("A1").value = formula('"History"&A1');
      now.getCell("A2").value = formula("History!A1");
      now.getCell("A3").value = { text: "go", hyperlink: "#History!A1" };
    });
    expect(sheets.map((sheet) => sheet.name)).toEqual(["History 2", "Now"]);
    expect(sheets[1].cellData?.[2]?.[0]?.custom?.link).toMatchObject({ address: "#'History 2'!A1" });

    const [history, now] = await savedFile(workbook);
    expect(history.name).toBe("History 2");
    expect([1, 2].map((row) => now.getCell(row, 1).formula)).toEqual(['"History"&A1', "'History 2'!A1"]);
  });

  it("opens and is saved when two names have the same first 31 signs", async () => {
    const { workbook } = await opened([`${LONG}, early`, `${LONG}, late`, "Both"], ([, , both]) => {
      const [early, late] = ["early", "late"].map((time) => `'${LONG.replace("'", "''")}, ${time}'!A1`);
      both.getCell("A1").value = formula(`${early}+${late}`);
    });
    const [early, late, both] = await savedFile(workbook);
    expect([early.name, late.name]).toEqual([CUT, "The orchard's harvest of 2026 2"]);
    expect(both.getCell("A1").formula).toBe(
      "'The orchard''s harvest of 2026 b'!A1+'The orchard''s harvest of 2026 2'!A1",
    );
  });

  it("is saved when a person gave the name, with the formulas and links that call it", async () => {
    const name = "x".repeat(31);
    const cells = (...row: ICellData[]) => ({ cellData: { 0: Object.fromEntries(row.entries()) } });
    const sheets: Partial<IWorksheetData>[] = [
      { name: "History", ...cells({ v: 1 }) },
      { name, ...cells({ v: 2 }) },
      { name: `${name} (Copy)`, ...cells({ v: 3 }) },
      {
        name: "Now",
        ...cells(
          { f: `=History!A1+'${name} (Copy)'!A1+${name}!A1`, v: 6 },
          { v: "go", custom: { link: { place: `'${name} (Copy)'!A1` } } },
          { f: '="History"&A1', v: "History6" },
        ),
      },
    ];
    const snapshot = {
      id: "w",
      sheetOrder: sheets.map((_, i) => `s${i}`),
      sheets: Object.fromEntries(sheets.map((sheet, i) => [`s${i}`, sheet])),
    } as unknown as IWorkbookData;
    const before = structuredClone(snapshot);

    const saved = await savedFile(snapshot);
    const copy = `${"x".repeat(29)} 2`;
    expect(saved.map((ws) => ws.name)).toEqual(["History 2", name, copy, "Now"]);
    expect(saved[3].getCell("A1").formula).toBe(`'History 2'!A1+'${copy}'!A1+${name}!A1`);
    expect(saved[3].getCell("C1").formula).toBe('"History"&A1');
    expect(snapshot).toEqual(before);
    const again = (await parse(await serialize(snapshot))).workbook.sheets?.["sheet-4"];
    expect(again?.cellData?.[0]?.[1]?.custom?.link).toEqual({ place: `'${copy}'!A1` });
  });
});
