import ExcelJS from "exceljs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { ICellData, IWorkbookData } from "@univerjs/presets";
import { attachLinks, withHyperlinks, writeLinks, type CellLink } from "./links";
import { parse, serialize } from "./xlsxMapping";

type Cells = Record<number, Record<number, ICellData>>;

const TYPE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink";
const relationship = (id: string, target: string) =>
  `<Relationship Id="${id}" Type="${TYPE}" Target="${target}" TargetMode="External"/>`;

const linksIn = (cells: Cells) =>
  Object.fromEntries(
    Object.entries(cells).flatMap(([row, columns]) =>
      Object.entries(columns).map(([column, cell]) => [`${row},${column}`, cell.custom?.link as CellLink | undefined]),
    ),
  );

const attached = (hyperlinks: string, relationships = "", cells: Cells = { 0: { 0: { v: "words" } } }) => {
  attachLinks(cells, { hyperlinks: `<hyperlinks>${hyperlinks}</hyperlinks>`, relationships });
  return cells;
};

const book = (sheets: Record<string, Cells>): IWorkbookData =>
  ({
    id: "wb",
    name: "wb",
    styles: {},
    sheetOrder: Object.keys(sheets),
    sheets: Object.fromEntries(Object.entries(sheets).map(([name, cellData]) => [name, { id: name, name, cellData }])),
  }) as unknown as IWorkbookData;

const linked = (link: CellLink, cell: ICellData = { v: "words" }): ICellData => ({ ...cell, custom: { link } });

const partsOf = async (workbook: IWorkbookData, sheet = 1) => {
  const files = unzipSync(new Uint8Array(await serialize(workbook)));
  const text = (name: string) => (files[name] ? strFromU8(files[name]) : undefined);
  return {
    names: Object.keys(files),
    xml: text(`xl/worksheets/sheet${sheet}.xml`) ?? "",
    relationships: text(`xl/worksheets/_rels/sheet${sheet}.xml.rels`),
  };
};
const hyperlinksOf = (xml: string) => /<hyperlinks>.*<\/hyperlinks>/s.exec(xml)?.[0];

describe("reading a sheet's links", () => {
  it("puts the address, the place and the tip on the cell, beside what else it has", () => {
    const cells = attached(
      `<hyperlink ref="A1" r:id="rId2" location="part-2" tooltip="Go"/><hyperlink ref="B1" location="'Other sheet'!B2"/>`,
      relationship("rId1", "https://example.test/no") + relationship("rId2", "https://example.test/page"),
      { 0: { 0: { v: "a", custom: { written: "a" } }, 1: { f: "=1+1", v: 2 }, 2: { v: "c" } } },
    );
    expect(cells).toEqual({
      0: {
        0: {
          v: "a",
          custom: { written: "a", link: { address: "https://example.test/page", place: "part-2", tip: "Go" } },
        },
        1: { f: "=1+1", v: 2, custom: { link: { place: "'Other sheet'!B2" } } },
        2: { v: "c" },
      },
    });
  });

  it("puts a link over a range on each cell that is there, and makes none", () => {
    const cells = attached(`<hyperlink ref="A1:B3" location="S!A9"/>`, "", {
      0: { 0: { v: 1 }, 2: { v: "outside" } },
      2: { 1: { v: 2 } },
      3: { 0: { v: "below" } },
    });
    const link = { place: "S!A9" };
    expect(linksIn(cells)).toEqual({ "0,0": link, "0,2": undefined, "2,1": link, "3,0": undefined });
  });

  it.each([
    ["&amp; and quotes", "?a=1&amp;b=&quot;two&quot;&amp;c='three'", `?a=1&b="two"&c='three'`],
    ["an address that was escaped before", "?a=1&amp;amp;b=%22x%22", "?a=1&amp;b=%22x%22"],
    ["numbered signs", "?q=&#39;a&#x27;&#x1F600;", "?q='a'\u{1F600}"],
    ["a bare >", "?q=a>b&amp;c=/", "?q=a>b&c=/"],
  ])("reads %s once", (_what, inFile, address) => {
    const cells = attached(`<hyperlink ref="A1" r:id="rId1"/>`, relationship("rId1", `https://example.test/${inFile}`));
    expect(linksIn(cells)).toEqual({ "0,0": { address: `https://example.test/${address}` } });
  });

  it("leaves out an address that isn't there or that no file can hold, and keeps the place beside it", () => {
    const cells = attached(
      `<hyperlink ref="A1" r:id="rId9"/><hyperlink ref="B1" r:id="rId1"/><hyperlink ref="C1" r:id="rId1" location="S!A1"/>`,
      relationship("rId1", "https://example.test/&#1;"),
      { 0: { 0: { v: 1 }, 1: { v: 2 }, 2: { v: 3 } } },
    );
    expect(linksIn(cells)).toEqual({ "0,0": undefined, "0,1": undefined, "0,2": { place: "S!A1" } });
  });
});

describe("whether a save keeps every link of a sheet", () => {
  const isAllKept = (hyperlinks: string, cells: Cells, relationships = "") =>
    attachLinks(cells, { hyperlinks: `<hyperlinks>${hyperlinks}</hyperlinks>`, relationships });
  const words = (): Cells => ({ 0: { 0: { v: "a" }, 1: { v: "b" } } });

  it.each<[string, ICellData, boolean]>([
    ["a number", { v: 0 }, true],
    ["a formula without a result", { f: "=B1" }, true],
    ["text of no length", { v: "" }, false],
    ["a border", { s: { bd: {} } }, false],
  ])("on a cell with %s", (_what, cell, isKept) => {
    expect(isAllKept(`<hyperlink ref="A1" location="S!A9"/>`, { 0: { 0: cell } })).toBe(isKept);
  });

  it.each([
    ["an address no file can hold", `<hyperlink ref="A1" r:id="rId1"/>`],
    ["such an address beside a place", `<hyperlink ref="A1" r:id="rId1" location="S!A9"/>`],
    ["such a place beside an address", `<hyperlink ref="A1" r:id="rId2" location="&#1;"/>`],
    ["an address the file doesn't have", `<hyperlink ref="A1" r:id="rId9"/>`],
    ["a cell that no sheet has", `<hyperlink ref="A0" r:id="rId2"/>`],
  ])("not with %s", (_what, lost) => {
    const relationships =
      relationship("rId1", "https://example.test/&#1;") + relationship("rId2", "https://example.test/");
    expect(isAllKept(`<hyperlink ref="B1" r:id="rId2" location=""/>`, words(), relationships)).toBe(true);
    expect(isAllKept(`<hyperlink ref="B1" r:id="rId2" location=""/>${lost}`, words(), relationships)).toBe(false);
  });

  it("not when another link takes one of its cells", () => {
    const both = `<hyperlink ref="A1:B1" location="S!A8"/><hyperlink ref="B1" location="S!A9"/>`;
    expect(isAllKept(both, words())).toBe(false);
  });

  it("not with more than Excel takes in a sheet", () => {
    const column = (rows: number): Cells =>
      Object.fromEntries(Array.from({ length: rows }, (_, r) => [r, { 0: { v: r } }]));
    const link = `<hyperlink ref="A1:A70000" location="S!A9"/>`;
    expect(isAllKept(link, column(65_530))).toBe(true);
    expect(isAllKept(link, column(65_531))).toBe(false);
  });
});

describe("the place of the links in a sheet's XML", () => {
  const VALIDATIONS = `<dataValidations count="1"><dataValidation sqref="A1"/></dataValidations>`;
  const PRINT = `<printOptions gridLines="1"/>`;
  const MARGINS = `<pageMargins left="1"/>`;
  const LINKS = `<hyperlinks><hyperlink ref="A1"/></hyperlinks>`;

  const present = [false, true];
  const cases = present.flatMap((v) => present.flatMap((p) => present.map((m) => [v, p, m] as const)));

  it.each(cases)("with dataValidations %s, printOptions %s, pageMargins %s", (validations, print, margins) => {
    const before = `<worksheet><sheetData/><mergeCells/>${validations ? VALIDATIONS : ""}`;
    const after = `${print ? PRINT : ""}${margins ? MARGINS : ""}`;
    for (const rest of ["", "<pageSetup/>", "<rowBreaks/>", "<drawing/>", "<tableParts/>", "<extLst/>"]) {
      const sheet = `${before}${after}${rest}</worksheet>`;
      expect(withHyperlinks(sheet, LINKS)).toBe(`${before}${LINKS}${after}${rest}</worksheet>`);
    }
  });
});

describe("saving links", () => {
  it("writes each with its address, place and tip, escaped once", async () => {
    const { xml, relationships } = await partsOf(
      book({
        S: {
          0: {
            0: linked({
              address: `https://example.test/?a=1&b="two"&c='x'`,
              place: "part-2",
              tip: 'The "site" & <look>',
            }),
          },
          1: { 0: linked({ address: "https://example.test/?a=1&amp;b=%22x%22" }) },
          2: { 27: linked({ place: "'Other sheet'!B2", tip: "two\nlines" }) },
        },
      }),
    );
    expect(hyperlinksOf(xml)).toBe(
      `<hyperlinks><hyperlink ref="A1" r:id="rIdLink1" location="part-2" tooltip="The &quot;site&quot; &amp; &lt;look&gt;"/>` +
        `<hyperlink ref="A2" r:id="rIdLink2"/>` +
        `<hyperlink ref="AB3" location="&apos;Other sheet&apos;!B2" tooltip="two&#10;lines"/></hyperlinks>`,
    );
    expect(relationships).toBe(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        relationship("rIdLink1", "https://example.test/?a=1&amp;b=&quot;two&quot;&amp;c=&apos;x&apos;") +
        relationship("rIdLink2", "https://example.test/?a=1&amp;amp;b=%22x%22") +
        `</Relationships>`,
    );
  });

  it("names an address once for all its cells, and each sheet its own", async () => {
    const same = linked({ address: "https://example.test/a" });
    const workbook = book({
      "One & two": { 0: { 0: same, 1: same } },
      None: { 0: { 0: { v: 1 } } },
      Three: { 0: { 0: same } },
    });
    const [one, none, three] = await Promise.all([1, 2, 3].map((sheet) => partsOf(workbook, sheet)));
    expect(hyperlinksOf(one.xml)).toBe(
      `<hyperlinks><hyperlink ref="A1" r:id="rIdLink1"/><hyperlink ref="B1" r:id="rIdLink1"/></hyperlinks>`,
    );
    expect(one.relationships?.match(/Target="[^"]*"/g)).toEqual(['Target="https://example.test/a"']);
    expect([hyperlinksOf(none.xml), none.relationships]).toEqual([undefined, undefined]);
    expect(hyperlinksOf(three.xml)).toBe(`<hyperlinks><hyperlink ref="A1" r:id="rIdLink1"/></hyperlinks>`);
  });

  it("writes none on a cell without a value", async () => {
    const link = { address: "https://example.test/" };
    const { xml, names } = await partsOf(
      book({ S: { 0: { 0: linked(link, {}), 1: linked(link, { v: "" }), 2: linked(link, { s: { bl: 1 } }) } } }),
    );
    expect(xml).not.toContain("hyperlink");
    expect(names.filter((name) => name.includes("worksheets/_rels"))).toEqual([]);
  });

  it("adds to the relationships a sheet has", async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("S").getCell("A1").value = "words";
    const files = unzipSync(new Uint8Array(await wb.xlsx.writeBuffer()));
    const own = `<Relationship Id="rId1" Type="t" Target="../drawings/drawing1.xml"/>`;
    files["xl/worksheets/_rels/sheet1.xml.rels"] = strToU8(`<Relationships xmlns="x">${own}</Relationships>`);
    const file = new Uint8Array(zipSync(files)).buffer;
    const saved = await writeLinks(file, new Map([["S", [{ ref: "A1", link: { address: "https://example.test/" } }]]]));
    expect(strFromU8(unzipSync(new Uint8Array(saved))["xl/worksheets/_rels/sheet1.xml.rels"])).toBe(
      `<Relationships xmlns="x">${own}${relationship("rIdLink1", "https://example.test/")}</Relationships>`,
    );
  });

  it("writes no more in a sheet than Excel takes", async () => {
    const ref = (i: number) => ({ ref: `A${i + 1}`, link: { place: "S!A1" } });
    const many = Array.from({ length: 65_531 }, (_, i) => ref(i));
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("S").getCell("A1").value = "words";
    const saved = await writeLinks(await wb.xlsx.writeBuffer(), new Map([["S", many]]));
    const xml = strFromU8(unzipSync(new Uint8Array(saved))["xl/worksheets/sheet1.xml"]);
    expect(xml.match(/<hyperlink /g)).toHaveLength(65_530);
  });

  it("hands back the same file when there are none", async () => {
    const file = new Uint8Array([1, 2, 3]).buffer;
    expect(await writeLinks(file, new Map())).toBe(file);
  });

  it("is read again by Sheets and by ExcelJS as it was", async () => {
    const links = [
      { address: `https://example.test/?a=1&b="two"`, place: "part-2", tip: "Go & look" },
      { address: "mailto:someone@example.test?subject=Hi&body=a%20b" },
      { place: "'It''s here'!B2" },
    ];
    const cells = {
      0: { 0: linked(links[0]), 1: linked(links[1], { v: 42 }), 2: linked(links[2], { f: "=1+1", v: 2 }) },
    };
    const bytes = await serialize(book({ S: cells }));
    const { workbook } = await parse(bytes.slice(0));
    const row = Object.values(workbook.sheets ?? {})[0]?.cellData?.[0];
    expect([0, 1, 2].map((column) => row?.[column]?.custom)).toEqual(links.map((link) => ({ link })));
    expect(row?.[2]).toMatchObject({ f: "=1+1", v: 2 });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes);
    expect(wb.worksheets[0].getCell("A1").hyperlink).toBe(links[0].address);
  });
});
